# PHASE 25 — Performance & Observability

> **Estado**: 🟡 **PARTIAL** (re-abierta tras audit Opus 2026-05-05)
> **Predecesoras**: PHASE-22 (CI básico) + PHASE-23 (audit log)
> **Owner sugerido**: L2 mostly
> **Decisiones referenciadas**: D-AUD (multi-tenant), D-08

## ⚠️ Estado real (audit Opus)

Lo que está hecho:
- ✅ T-25.1 logger Pino — base instalada en `apps/web/src/lib/logger.ts` y `packages/core/src/lib/logger.ts`. **Opus completó el reemplazo en 10 archivos críticos** (api/snapshots/*, api/action-logs, api/cron/daily-briefing, lib/learning-pipeline/{collector,proposer}, lib/skill-suggestions/detector, lib/crypto).
- ✅ T-25.4 LRU cache: `apps/web/src/lib/cache.ts` operativo.
- ✅ Tabla `request_metric` definida en schema.

Lo que queda pendiente (movido a PHASE-28):
- ⚠️ ~30 `console.X` residuales en archivos no críticos (T-28.1).
- ❌ Tabla `request_metric` NUNCA se popula — falta middleware de captura (T-28.3).
- ❌ UI `/admin/metrics` no implementada (T-28.4).
- ❌ Sentry config no creado (T-25.5 sigue todo).
- ❌ Request ID propagation parcial (T-25.2 — implementado en chat/route pero no en otras).

---

## 🎯 Contexto

Hoy:
- Logging vía `console.log/error` desordenado, sin niveles ni correlación.
- 0 métricas operacionales (response times, p95, error rate por endpoint).
- 0 caching — cada request al chat re-genera system prompt + reseta registry (mitigado por singleton, pero no compartido entre workers).
- Errores se pierden en logs de Vercel sin agrupación.

Esta fase entrega: logger estructurado, métricas exportables, caching de reads frecuentes, error tracking.

---

## 📋 Microtareas

### T-25.1 [L2] — Logger estructurado Pino

**Archivos nuevos**:
- `apps/web/src/lib/logger.ts`
- `packages/core/src/lib/logger.ts` (mismo wrapper, separado por package)

**Implementación**:
```ts
import pino from "pino";

const isDev = process.env.NODE_ENV !== "production";
const isVercel = !!process.env.VERCEL;

export const logger = pino({
  level: process.env.LOG_LEVEL || (isDev ? "debug" : "info"),
  ...(isDev && {
    transport: {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "HH:MM:ss" },
    },
  }),
  // En producción: JSON estructurado para que Vercel/Datadog lo parseen
  base: {
    env: process.env.NODE_ENV,
    region: process.env.VERCEL_REGION,
  },
  redact: ["req.headers.authorization", "*.apiKey", "*.password", "*.token"],
});

// Helper para crear child logger con contexto de request
export function requestLogger(meta: { reqId?: string; userId?: string; locationId?: string }) {
  return logger.child(meta);
}
```

**Reemplazar todos los `console.log/error/warn`** en hot paths:
- `apps/web/src/app/api/**/*.ts`
- `packages/core/src/agent/runtime.ts`
- `packages/core/src/ghl/client.ts`
- `apps/web/src/lib/core-bridge.ts`

**Convención de niveles**:
- `error` — fallo que requiere investigación humana
- `warn` — degraded state (rate limit, fallback activado)
- `info` — eventos normales (request entró, skill ejecutada)
- `debug` — detalle para development (no log en prod por defecto)

**Acceptance**:
- 0 `console.log` residuales en hot paths post-cambio.
- Logs en JSON en prod, pretty en dev.
- Secrets redactados automáticamente.
- Test: `logger.info({ apiKey: "xxx" }, "test")` → output sin la key.

---

### T-25.2 [L2] — Request ID propagation

**Archivos nuevos**:
- `apps/web/src/middleware.ts` (extender — ya existe)
- `apps/web/src/lib/request-context.ts`

**Idea**: cada request entrante recibe un `reqId` (UUID v7 o nanoid). Se inyecta en headers, se pasa a logger, se incluye en action_logs y en respuestas (para que Mario pueda buscar bugs por reqId).

**Middleware**:
```ts
import { v4 as uuid } from "uuid";

const reqId = req.headers.get("x-request-id") || uuid();
const response = NextResponse.next();
response.headers.set("x-request-id", reqId);
return response;
```

**En API routes**:
```ts
const reqId = req.headers.get("x-request-id") || uuid();
const log = requestLogger({ reqId, userId, locationId });
log.info({ method: "POST", path: "/api/chat" }, "Request iniciada");
```

**Acceptance**:
- Header `x-request-id` presente en cada respuesta.
- Logs incluyen reqId consistente a través de todo el flujo de un request.
- Mario puede grep `reqId=abc123` y ver el trace completo.

---

### T-25.3 [L2] — Métricas operacionales

**Archivo nuevo**: `apps/web/src/lib/metrics.ts`

Tabla DB nueva:
```ts
export const requestMetrics = sqliteTable("request_metric", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  reqId: text("req_id").notNull(),
  endpoint: text("endpoint").notNull(),
  method: text("method").notNull(),
  status: integer("status").notNull(),  // HTTP status
  durationMs: integer("duration_ms").notNull(),
  userId: text("user_id"),
  locationId: text("location_id"),
  errorMessage: text("error_message"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});
```

**Helper**:
```ts
export async function recordMetric(meta: {
  reqId: string;
  endpoint: string;
  method: string;
  status: number;
  durationMs: number;
  userId?: string;
  locationId?: string;
  errorMessage?: string;
}) {
  await db.insert(requestMetrics).values(meta);
}
```

**Wrapper para API routes** — patrón:
```ts
export async function POST(req: Request) {
  const start = Date.now();
  const reqId = req.headers.get("x-request-id") || uuid();
  let status = 500;
  try {
    // ... lógica ...
    status = 200;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: "..." }, { status: 500 });
  } finally {
    await recordMetric({
      reqId,
      endpoint: "/api/chat",
      method: "POST",
      status,
      durationMs: Date.now() - start,
    });
  }
}
```

**Vista** `/admin/metrics`:
- p50, p95, p99 por endpoint (últimos 7 días)
- Error rate por endpoint
- Top 10 endpoints más lentos
- Throughput (requests/hora)

**Acceptance**:
- Cada request a /api/* persiste métrica.
- Vista admin renderiza tabla agregada.
- SQL para p95: `SELECT endpoint, percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms) FROM request_metric WHERE created_at > ...`

---

### T-25.4 [L2] — Caching layer para reads frecuentes

**Archivo nuevo**: `apps/web/src/lib/cache.ts`

In-memory LRU cache simple (no Redis por ahora — Vercel Pro tiene KV, pero V1 in-memory):

```ts
type CacheEntry<T> = { value: T; expiresAt: number };
const cache = new Map<string, CacheEntry<unknown>>();
const MAX_SIZE = 1000;

export function cacheGet<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  if (cache.size >= MAX_SIZE) {
    // Evict oldest
    const oldest = Array.from(cache.entries()).sort((a, b) => a[1].expiresAt - b[1].expiresAt)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function cacheInvalidate(prefix: string): number {
  let count = 0;
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) {
      cache.delete(key);
      count++;
    }
  }
  return count;
}
```

**Aplicar a** (TTL 60s):
- `/api/snapshots/list` (catálogo YAML cambia raramente)
- `loadAgentPersona()` — system prompt
- skills registry construction (ya está cacheado en core-bridge)

**Invalidar** cuando:
- Custom snapshot creado/modificado/eliminado → `cacheInvalidate("snapshots:")`
- Prompt version aplicada (PHASE-21) → `cacheInvalidate("persona:")`

**Acceptance**:
- Hit rate > 80% en `/api/snapshots/list` después de warmup.
- Invalidación funciona end-to-end (crear custom → list devuelve nuevo item).
- Métricas de cache hit/miss expuestas en `/admin/metrics`.

---

### T-25.5 [L1] — Sentry / error tracking

**Archivo nuevo**: `apps/web/sentry.client.config.ts`, `apps/web/sentry.server.config.ts`

Integración estándar de Sentry (free tier hasta 5K errores/mes):

```ts
// sentry.server.config.ts
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 0.1, // 10% de requests trazados
  environment: process.env.NODE_ENV,
  beforeSend(event) {
    // Redact sensitive data
    if (event.request?.headers) {
      delete event.request.headers["authorization"];
      delete event.request.headers["cookie"];
    }
    return event;
  },
});
```

**Variables nuevas**: `SENTRY_DSN` en `.env.example`.

**Acceptance**:
- Error en /api/chat aparece en Sentry dashboard.
- PII redactada (no se envían tokens).
- Alertas de Sentry → Slack si error rate > 5%/hora.

---

### T-25.6 [L1] — Cleanup de console.log finales

**Archivo a editar**: todos los hot paths con `console.log` residual.

Después de T-25.1, debería quedar 0. Pero hacer un sweep final:

```bash
grep -rn "console\." apps/web/src packages/core/src \
  --include="*.ts" --include="*.tsx" \
  | grep -v __tests__ | grep -v __smoke__
```

Reemplazar cada uno por `logger.X(...)` apropiado (info, debug, warn, error).

**Acceptance**:
- Output del grep arriba: 0 hits.
- Logs en prod son JSON válido (npm run build && npm start | jq verifica formato).

---

## 📦 Definition of Done

- [ ] Pino logger inyectado en TODO hot path
- [ ] reqId propagado y trazable
- [ ] Tabla `request_metric` populando + vista `/admin/metrics`
- [ ] LRU cache reduce latencia de `/api/snapshots/list` (medible)
- [ ] Sentry capturando errors con PII redactada
- [ ] 0 `console.log` residuales fuera de tests
