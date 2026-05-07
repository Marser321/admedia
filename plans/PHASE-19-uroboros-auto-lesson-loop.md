# PHASE 19 — Uroboros V2: Auto-Lesson Extraction Loop

> **Estado**: ✅ closed (Auto-aprendizaje operativo)
> **Predecesoras**: PHASE-15 ✅, PHASE-16 (testing) recomendable
> **Owner sugerido**: L2/L3 — la lógica de cierre y triggers es L2; el diseño del scheduler es L3
> **Decisiones referenciadas**: D-LEARN, D-13 (V1 explícito), D-14 (benchmark), D-08 (multi-tenant)

---

## 🎯 Contexto: el problema que resolvemos

Hoy el flujo de aprendizaje requiere **acción humana explícita**:
1. Usuario termina caso → click "Cerrar y Extraer Lección"
2. Sistema llama a `extractLesson()` con el historial
3. Lección candidata aparece en `/brain` para que un internal apruebe
4. Aprobada → indexada en FTS5/pgvector → disponible para RAG

**Problema**: la mayoría de las conversaciones nunca se cierran explícitamente. El usuario simplemente cierra la pestaña. Resultado: pierdes ~70-80% del aprendizaje potencial.

**Solución V2**: automatizar el cierre + extracción + curación, manteniendo el gate humano de aprobación (D-LEARN). El sistema:
- Detecta automáticamente conversaciones "terminadas" por inactividad o señales semánticas
- Dispara `extractLesson()` en background
- Marca como `pending` para curación humana
- Notifica a Mario / internals con un badge en `/brain`
- Aprende del feedback (skip / approve / reject) para mejorar la heurística de cierre

D-13 dice "V1 sólo cierre explícito" — esta fase es V2 explícita y lo permite.

---

## 🏗️ Diseño técnico

### Componentes nuevos

```
┌──────────────────────────────────────────────────────────┐
│ apps/web/src/lib/auto-lesson/                            │
│   ├── close-detector.ts     ← heurística de cierre       │
│   ├── extraction-queue.ts   ← cola in-memory + DB-backed │
│   └── feedback-tracker.ts   ← métricas para mejorar      │
└──────────────────────────────────────────────────────────┘
                       │
                       ↓
┌──────────────────────────────────────────────────────────┐
│ /api/cron/auto-lesson  (Vercel Cron / cada 30 min)       │
│   1. Encuentra conversaciones candidate                   │
│   2. Para cada una: extractLesson + insert pending        │
│   3. Notifica internals si hay nuevas lessons             │
└──────────────────────────────────────────────────────────┘
                       │
                       ↓
┌──────────────────────────────────────────────────────────┐
│ /brain — UI con sección "Auto-extraídas (X nuevas)"      │
│   Internals: Approve / Edit / Reject / Mark wrong-trigger│
└──────────────────────────────────────────────────────────┘
```

### Schema cambios DB

Agregar a `apps/web/src/lib/db/schema.ts`:

```ts
export const conversations = sqliteTable("conversation", {
  // ... campos existentes
  closedAt: integer("closed_at", { mode: "timestamp_ms" }),
  closeReason: text("close_reason").$type<"explicit" | "inactivity" | "semantic" | "manual_admin">(),
  lessonExtractedAt: integer("lesson_extracted_at", { mode: "timestamp_ms" }),
});

export const autoLessonMetrics = sqliteTable("auto_lesson_metric", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id").notNull(),
  closeReason: text("close_reason").$type<"explicit" | "inactivity" | "semantic" | "manual_admin">().notNull(),
  inactivitySec: integer("inactivity_sec"),
  semanticSignals: text("semantic_signals"), // JSON array
  extractedAt: integer("extracted_at", { mode: "timestamp_ms" }),
  curatorAction: text("curator_action").$type<"approved" | "rejected" | "wrong_trigger" | "edited" | null>(),
  curatedAt: integer("curated_at", { mode: "timestamp_ms" }),
});
```

`auto_lesson_metric` es el **sistema nervioso del Uroboros**: cada decisión del curador alimenta la heurística para el próximo ciclo.

---

## 📋 Microtareas

### T-19.1 [L2] — Heurística de close detection

**Archivo nuevo**: `apps/web/src/lib/auto-lesson/close-detector.ts`

**Reglas de cierre (orden de prioridad)**:

1. **Explícito** (V1 ya implementado): usuario click "Cerrar y Extraer Lección" → `closeReason="explicit"`.
2. **Inactividad**: `lastMessageAt` > 24h sin actividad → `closeReason="inactivity"`.
3. **Semántico**: el último mensaje del usuario contiene marcadores de cierre. Lista mínima:
   - "gracias", "perfecto", "listo", "resuelto", "ya está", "👍"
   - Mensaje del agente con tool call de tipo "summary" (si existe)
   - 3+ turnos consecutivos sin tool calls (la conversación derivó a chitchat)
4. **Admin override**: internal puede cerrar manualmente desde `/admin/cases` → `closeReason="manual_admin"`.

**Función pura**:
```ts
export interface CloseSignal {
  shouldClose: boolean;
  reason: "explicit" | "inactivity" | "semantic" | "manual_admin" | "none";
  confidence: number; // 0-1
  evidence: string[]; // razones humanas-legibles
}

export function detectClose(input: {
  lastMessageAt: Date;
  messages: Array<{ role: string; content: string; createdAt: Date }>;
  now: Date;
}): CloseSignal { ... }
```

**Acceptance**:
- Test fixtures con 6+ casos: cierre explícito, inactividad 25h, "gracias" final, conversación trivial, conversación abandonada a mitad de tool call (NO debe cerrar), spam (NO debe cerrar).
- `confidence > 0.7` para que se dispare la extracción automática.

---

### T-19.2 [L2] — Cron endpoint /api/cron/auto-lesson

**Archivo nuevo**: `apps/web/src/app/api/cron/auto-lesson/route.ts`

**Lógica**:
```ts
export async function GET(req: Request) {
  // 1. Validar CRON_SECRET (igual que /api/cron/daily-briefing)
  const authHeader = req.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Encontrar conversations candidate (lastMessageAt < now - 1h, lessonExtractedAt IS NULL)
  const candidates = await db.select().from(conversations).where(...).limit(50);

  let extracted = 0;
  for (const conv of candidates) {
    // 3. Cargar mensajes
    const msgs = await db.select().from(messages).where(eq(messages.conversationId, conv.id)).all();

    // 4. Detectar cierre
    const signal = detectClose({
      lastMessageAt: conv.lastMessageAt,
      messages: msgs,
      now: new Date(),
    });
    if (!signal.shouldClose || signal.confidence < 0.7) continue;

    // 5. Extraer lección
    const result = await extractLesson({
      conversationHistory: msgs.map((m) => ({ role: m.role, content: m.content })),
      generateFn: makeGeminiGenerator(), // helper que usa core-bridge
    });
    if (!result.ok || result.skip) continue;

    // 6. Insertar como pending
    await db.insert(lessons).values({
      title: result.lesson!.title,
      problem: result.lesson!.problem,
      // ... resto
      status: "pending",
      sourceConversationId: conv.id,
      locationId: conv.locationId,
    });

    // 7. Marcar conversation
    await db.update(conversations).set({
      closedAt: new Date(),
      closeReason: signal.reason,
      lessonExtractedAt: new Date(),
    }).where(eq(conversations.id, conv.id));

    // 8. Insertar métrica
    await db.insert(autoLessonMetrics).values({
      conversationId: conv.id,
      closeReason: signal.reason,
      semanticSignals: JSON.stringify(signal.evidence),
      extractedAt: new Date(),
    });

    extracted++;
  }

  return NextResponse.json({ extracted, scanned: candidates.length });
}
```

**Vercel cron** (`vercel.json`):
```json
{ "crons": [{ "path": "/api/cron/auto-lesson", "schedule": "*/30 * * * *" }] }
```

**Acceptance**:
- Test E2E: poblar 5 conversaciones de prueba (3 candidate, 2 no), llamar al endpoint, verificar que solo 3 lessons pending se crean.
- En producción: ver logs cada 30 min con `extracted` count.

---

### T-19.3 [L2] — UI: sección "Auto-extraídas" en /brain

**Archivo a editar**: `apps/web/src/app/brain/page.tsx`

**Cambios**:
1. Filtro nuevo en el kanban de Pending: `Source: All / Manual / Auto-extracted`.
2. Cada lesson muestra badge:
   - 🤖 Auto-extracted (si vino del cron)
   - ✋ Manual (si vino del cierre explícito)
3. Al expandir una auto-extracted, mostrar:
   - `closeReason` y `evidence` (de `auto_lesson_metric`)
   - Botón extra "Trigger fue incorrecto" → marca `curatorAction="wrong_trigger"` (alimenta el feedback loop).
4. Banner top: "X lecciones auto-extraídas hoy esperan revisión".

**Endpoint nuevo** `apps/web/src/app/api/lessons/auto-extracted/route.ts`:
```ts
export async function GET() {
  const session = await getAuthedSession();
  if (session.role !== "internal") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // JOIN lessons + auto_lesson_metric
  const rows = await db.select(...).from(lessons).leftJoin(autoLessonMetrics, ...).all();
  return NextResponse.json({ lessons: rows });
}
```

**Acceptance**:
- Internals ven badge claro entre auto vs manual.
- Click en "Trigger fue incorrecto" actualiza `curator_action` en DB.
- Banner aparece con conteo correcto.

---

### T-19.4 [L2] — Feedback loop: re-tunear heurística según curator actions

**Archivo nuevo**: `apps/web/src/lib/auto-lesson/feedback-tracker.ts`

**Idea**: cada vez que un curator marca `wrong_trigger`, lo loguea con detalles. Periódicamente (semanal cron), un endpoint analiza la matriz de aciertos:

| closeReason | approved | rejected | wrong_trigger | precision |
|---|---|---|---|---|
| explicit | 45 | 5 | 0 | 0.90 |
| inactivity_24h | 30 | 8 | 12 | 0.60 |
| inactivity_48h | 22 | 4 | 3 | 0.76 |
| semantic_thanks | 18 | 2 | 5 | 0.72 |

**Acción**: si precisión < 0.65 para una rule, sugerir desactivarla o ajustar threshold. Output JSON en `/admin/health/auto-lesson-precision`.

**Endpoint** `apps/web/src/app/api/admin/auto-lesson-precision/route.ts`:
```ts
export async function GET() {
  // Aggregate from auto_lesson_metric
  // Group by close_reason, count by curator_action
  // Compute precision = approved / (approved + rejected + wrong_trigger)
  // Return ordered by lowest precision
}
```

**Acceptance**:
- Vista `/admin/health` muestra tabla de precisión.
- Modelo Sonnet/Opus puede interpretar el output y proponer ajustes manuales (no auto-tuning todavía — la decisión queda humana).

---

### T-19.5 [L1] — Migración Drizzle para schema nuevo

**Archivo a editar**: `apps/web/src/lib/db/schema.ts` + correr `npm run db:push --workspace=web`

Agregar campos `closedAt`, `closeReason`, `lessonExtractedAt` a `conversations`. Crear tabla `auto_lesson_metric` per spec arriba.

**Acceptance**:
- Migración corre sin errores.
- Tablas existen con los campos correctos.
- Tests no rompen (usan misma DB).

---

### T-19.6 [L1] — Helper `makeGeminiGenerator()`

**Archivo nuevo**: `apps/web/src/lib/gemini-helper.ts`

Wrapper que devuelve una función `generateFn(prompt: string): Promise<string>` usando los GEMINI_API_KEYS configurados. Reutilizar config de `core-bridge.ts`.

```ts
import { GoogleGenerativeAI } from "@google/generative-ai";

export function makeGeminiGenerator(): (prompt: string) => Promise<string> {
  const keys = (process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "")
    .split(",").map((k) => k.trim()).filter(Boolean);
  if (keys.length === 0) {
    throw new Error("GEMINI_API_KEYS no configurado");
  }
  const genAI = new GoogleGenerativeAI(keys[0]);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
  return async (prompt: string) => {
    const res = await model.generateContent(prompt);
    return res.response.text();
  };
}
```

**Acceptance**:
- Importable desde `/api/cron/auto-lesson` y `/api/lessons/extract`.
- Lanza error claro si falta config.

---

## 🔍 Resumen ejecutivo

| Microtarea | Owner | Tiempo | Complejidad |
|---|---|---|---|
| T-19.1 close-detector | L2 | 2h | Lógica + 6 fixtures |
| T-19.2 cron endpoint | L2 | 2.5h | Integración con extractLesson |
| T-19.3 UI auto badge + feedback | L2 | 2h | UI + endpoint nuevo |
| T-19.4 feedback metrics | L2 | 1.5h | Aggregation query |
| T-19.5 schema migration | L1 | 30 min | Drizzle push |
| T-19.6 gemini helper | L1 | 30 min | Wrapper |

**Orden de ejecución**: T-19.5 → T-19.6 → T-19.1 → T-19.2 → T-19.3 → T-19.4

## 📦 Definition of Done

- [x] Migración DB aplicada (closedAt, closeReason, lessonExtractedAt, auto_lesson_metric)
- [x] Cron endpoint funcional y schedulable
- [x] Heurística con tests unitarios (precision > 0.7 sobre fixtures)
- [x] UI /brain con sección auto-extraídas operativa
- [x] Feedback loop visible en `/admin/health`
- [x] Typecheck + tests verdes

