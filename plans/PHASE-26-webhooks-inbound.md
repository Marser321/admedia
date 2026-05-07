# PHASE 26 — Webhooks Inbound de GHL (real-time event reactions)

> **Estado**: 📋 candidato
> **Predecesoras**: PHASE-23 (security — verificar firma), PHASE-25 (logger)
> **Owner sugerido**: L2 con apoyo L3 para diseño del dispatcher
> **Decisiones referenciadas**: D-AUD (multi-tenant), D-08

---

## 🎯 Contexto

Hoy `apps/web/src/app/api/webhooks/ghl/route.ts` solo loguea el payload sin hacer nada. GHL emite webhooks por: nuevo contacto, cambio de pipeline, cita agendada, mensaje recibido, opportunity creada/cerrada, workflow completado, etc.

Capturar estos eventos permite:
- **Notificaciones proactivas** ("3 leads nuevos sin contactar")
- **Auto-asignación de tareas** (lead nuevo → asignar a usuario X)
- **Auto-extracción de lecciones** (workflow completed → registrar el flujo como aprendido)
- **Triggers de skill chain** (cita agendada → auto-enviar mensaje de confirmación con doble confirmación)

Esta fase entrega: receiver seguro + dispatcher por tipo + handlers extensibles + retry queue para fallos.

---

## 📋 Microtareas

### T-26.1 [L2] — Receiver con verificación de firma

**Archivo a reescribir**: `apps/web/src/app/api/webhooks/ghl/route.ts`

GHL firma webhooks con HMAC-SHA256 usando un secret compartido (configurable en GHL Marketplace App).

```ts
import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { dispatchWebhookEvent } from "@/lib/webhooks/dispatcher";

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("x-ghl-signature");

  // 1. Verificar firma
  if (!signature || !verifySignature(body, signature)) {
    logger.warn({ ip: req.headers.get("x-forwarded-for") }, "Webhook con firma inválida");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // 2. Parse + persist evento crudo (para audit + retry)
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const locationId = (payload.locationId || (payload.location as any)?.id) as string | undefined;
  const eventType = payload.type as string | undefined;
  if (!locationId || !eventType) {
    return NextResponse.json({ error: "Missing locationId or type" }, { status: 400 });
  }

  const [event] = await db.insert(webhookEvents).values({
    type: eventType,
    locationId,
    payload: JSON.stringify(payload),
    signature,
    receivedAt: new Date(),
    status: "pending",
  }).returning();

  // 3. Ack rápido (< 5s para GHL)
  // 4. Dispatch async
  dispatchWebhookEvent(event.id).catch((err) => {
    logger.error({ err, eventId: event.id }, "Webhook dispatch falló");
  });

  return NextResponse.json({ received: true, eventId: event.id });
}

function verifySignature(body: string, signature: string): boolean {
  const secret = process.env.GHL_WEBHOOK_SECRET;
  if (!secret) {
    logger.error("GHL_WEBHOOK_SECRET no configurado");
    return false;
  }
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  return signature === expected;
}
```

**Acceptance**:
- Webhook con firma inválida → 401.
- Webhook válido → 200 ack en < 200ms.
- Evento persistido en `webhook_event` table.
- Dispatch async no bloquea respuesta.

---

### T-26.2 [L1] — Schema DB `webhook_event`

**Archivo a editar**: `apps/web/src/lib/db/schema.ts`

```ts
export const webhookEvents = sqliteTable("webhook_event", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").notNull(),  // "ContactCreate", "OpportunityStatusUpdate", etc
  locationId: text("location_id").notNull(),
  payload: text("payload").notNull(),  // JSON crudo
  signature: text("signature"),
  status: text("status").$type<"pending" | "processed" | "failed" | "ignored">().default("pending"),
  attempts: integer("attempts").default(0),
  lastError: text("last_error"),
  receivedAt: integer("received_at", { mode: "timestamp_ms" }).notNull(),
  processedAt: integer("processed_at", { mode: "timestamp_ms" }),
});
```

Index sugerido: `(status, receivedAt)` para queries de retry.

**Acceptance**: migración aplicada, tabla con índice.

---

### T-26.3 [L2] — Dispatcher por tipo de evento

**Archivo nuevo**: `apps/web/src/lib/webhooks/dispatcher.ts`

```ts
import type { Handler } from "./handlers/types";
import { contactCreateHandler } from "./handlers/contact-create";
import { opportunityStatusHandler } from "./handlers/opportunity-status";
import { appointmentBookedHandler } from "./handlers/appointment-booked";
import { logger } from "@/lib/logger";

const HANDLERS: Record<string, Handler> = {
  "ContactCreate": contactCreateHandler,
  "ContactUpdate": contactUpdateHandler,
  "OpportunityStatusUpdate": opportunityStatusHandler,
  "AppointmentCreate": appointmentBookedHandler,
  // ... extensible
};

export async function dispatchWebhookEvent(eventId: string): Promise<void> {
  const event = await db.query.webhookEvents.findFirst({ where: eq(webhookEvents.id, eventId) });
  if (!event) return;

  const handler = HANDLERS[event.type];
  if (!handler) {
    logger.info({ type: event.type }, "No handler para webhook type — ignorado");
    await db.update(webhookEvents).set({ status: "ignored" }).where(eq(webhookEvents.id, eventId));
    return;
  }

  try {
    const payload = JSON.parse(event.payload);
    await handler({ event, payload, locationId: event.locationId });
    await db.update(webhookEvents).set({ status: "processed", processedAt: new Date() })
      .where(eq(webhookEvents.id, eventId));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error({ err, eventId, type: event.type }, "Handler falló");
    await db.update(webhookEvents).set({
      status: "failed",
      attempts: event.attempts + 1,
      lastError: message,
    }).where(eq(webhookEvents.id, eventId));
  }
}
```

**Acceptance**:
- Dispatcher resuelve el handler correcto por type.
- Eventos sin handler quedan en `status="ignored"` con log.
- Errores en handler quedan en `status="failed"` con `lastError`.

---

### T-26.4 [L2] — 3 handlers iniciales

**Archivos nuevos**: `apps/web/src/lib/webhooks/handlers/<handler>.ts`

#### `contact-create.ts`
Cuando entra un contacto nuevo:
1. Verificar que ya no existe en messages (si hay conversación previa).
2. Si el cliente tiene tutor mode activado → encolar en `proactive_alert` para que el agente le notifique al user.
3. Si hay rule de auto-asignación (config futura) → asignar a un user.

#### `opportunity-status.ts`
Cuando una oportunidad cambia de stage:
1. Si pasó a "Cerrado Ganado" → trigger lesson extraction de la conversación origen (si la hay).
2. Si pasó a "Cerrado Perdido" → log para análisis batch (PHASE-21).

#### `appointment-booked.ts`
Cuando se agenda cita:
1. Buscar conversación que llevó a la cita (correlación por contactId).
2. Insertar action_log "appointment_booked" en la conversación.
3. Marcar conversation como `closeReason="explicit"` candidate (PHASE-19).

**Acceptance**:
- Cada handler tiene test con payload fixture real de GHL.
- Side effects (DB inserts) verificables.
- No tocar GHL desde handler (solo lectura — escritura va vía skills con doble confirmación).

---

### T-26.5 [L1] — Retry queue cron

**Archivo nuevo**: `apps/web/src/app/api/cron/webhook-retry/route.ts`

```ts
export async function GET(req: Request) {
  // Auth con CRON_SECRET
  const events = await db.select().from(webhookEvents).where(
    and(
      eq(webhookEvents.status, "failed"),
      lt(webhookEvents.attempts, 5),  // máx 5 retries
      lt(webhookEvents.receivedAt, sql`datetime('now', '-1 hour')`),  // 1h cooldown
    ),
  ).limit(20).all();

  for (const event of events) {
    await dispatchWebhookEvent(event.id);
  }

  return NextResponse.json({ retried: events.length });
}
```

Vercel cron cada hora.

**Acceptance**:
- Eventos `failed` con < 5 attempts se reintentan.
- Backoff: cooldown de 1h entre attempts.
- Después de 5 attempts → quedan en `failed` permanente para revisión humana.

---

### T-26.6 [L2] — UI `/admin/webhooks`

**Archivo nuevo**: `apps/web/src/app/admin/webhooks/page.tsx`

Vista timeline:
- Filtro por: type, status, locationId, fecha.
- Cada evento expandible muestra payload.
- Botón "Reintentar" manual para eventos `failed` con > 5 attempts.
- Stats top: events/hora, error rate por type.

**Acceptance**:
- Solo internals.
- Reintento manual funciona.
- Pagination si > 100 events.

---

## 📦 Definition of Done

- [ ] Receiver verifica firma HMAC-SHA256
- [ ] Eventos persisten en `webhook_event` table
- [ ] Dispatcher extensible con handlers por type
- [ ] 3 handlers iniciales con tests
- [ ] Retry queue con backoff
- [ ] Vista admin para inspección
- [ ] `GHL_WEBHOOK_SECRET` documentado en `.env.example`
