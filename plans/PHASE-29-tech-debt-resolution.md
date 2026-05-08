# PHASE 29 — Technical Debt Resolution

> **Estado**: 📋 ready (12 microtareas para modelos chicos)
> **Origen**: audit Opus 2026-05-05 sobre fases 19-25
> **Nota**: PHASE-28 quedó reservada para Analytics Dashboard (Codex).
> **Owner sugerido**: L1 para cleanup mecánico, L2 para UI dashboards
> **Decisiones referenciadas**: D-08 (multi-tenant), AGENTS.md §7 (zero `any`)

---

## 🎯 Contexto

Las fases 19-25 fueron marcadas ✅ closed pero el audit Opus reveló **30% de deuda técnica oculta**. Opus ya resolvió lo crítico (zod en 8 rutas, console.log en 10 hot paths, `any` en chat/lessons/cron, `validateRequestBody` helper). Esta fase termina lo restante: cleanup mecánico + UIs faltantes + tabla `request_metric` populada.

**Lo que YA arregló Opus** (no tocar):
- ✅ `apps/web/src/lib/validate-request.ts` — helper `parseJsonBody` + `handleApiError`
- ✅ 8 rutas con zod + auth-guard: snapshots/{preview,import,[id]/draft,[id]/compare}, lessons/extract, admin/{skill-gaps[id],learning-proposals[id],tutorials}, settings/ghl
- ✅ console.X reemplazado en 10 archivos: deploy, [id], customize, dry-run, action-logs, daily-briefing, proposer, collector, detector, crypto
- ✅ `any` eliminados en chat/route.ts, lessons/route.ts, cron/auto-lesson/route.ts
- ✅ vercel.json con 7 crons declarados
- ✅ PHASE-25 reabierta como 🟡 partial

---

## 📋 Microtareas pendientes

### T-28.1 [L1] — Cleanup de los `console.X` no críticos restantes

**Comando para listar restantes**:
```bash
cd app_inteligencia
grep -rn "console\.\(log\|error\|warn\|info\|debug\)" \
  apps/web/src packages/core/src \
  --include="*.ts" --include="*.tsx" \
  | grep -v __tests__ | grep -v __smoke__ | grep -v scripts/
```

Esperado: ~30 hits. Para cada uno:
1. Si es `console.log` de debug → eliminar.
2. Si es `console.error` legítimo en catch → reemplazar por `logger.error({ err: ... }, "mensaje")`.
3. Si es `console.warn` → `logger.warn(...)`.

**Archivos donde NO tocar**: `lib/db/seed.ts` (script CLI), `scripts/*` (scripts standalone). En esos `console` está OK.

**Acceptance**:
- Output del grep arriba: 0 hits en hot paths.
- `npm run typecheck` verde.

---

### T-28.2 [L1] — Eliminar `any` no críticos restantes

**Comando**:
```bash
grep -rn ": any\b\| as any\b" apps/web/src packages/core/src \
  --include="*.ts" --include="*.tsx" \
  | grep -v __tests__ | head -50
```

Esperado: ~25 hits. Estrategia por patrón:

| Patrón | Reemplazo |
|---|---|
| `catch (e: any)` | `catch (e: unknown)` + `if (e instanceof Error)` |
| `(x: any)` en `.map` | tipo del array (Drizzle: `typeof tabla.$inferSelect`) |
| `useState<any>` | interface explícita inline o importada |
| `as any` en assertions | tipo correcto, o `unknown` con narrow runtime |
| `(err: any)` en handlers Express/Next | `(err: unknown)` |

**Excepción aceptable**: `db = ... as any` en `apps/web/src/lib/db/index.ts:46` (Drizzle types complejos). Documentar con comentario `// drizzle-kit returns conditional union — see #ISSUE`.

**Acceptance**:
- Total `any` < 10 en código no-test (de los 40+ originales).
- Cada `any` restante tiene comentario justificando.

---

### T-28.3 [L2] — Middleware que popula `request_metric` automáticamente

**Archivo a editar**: `apps/web/src/middleware.ts` + `apps/web/src/lib/metrics.ts`

**Idea**: la tabla `request_metric` existe pero nadie la popula. Hay 2 opciones:

**Opción A (preferida)**: wrapper helper para API routes:
```ts
// apps/web/src/lib/api-wrapper.ts
export function withMetrics(handler: (req: Request, ctx: any) => Promise<Response>) {
  return async (req: Request, ctx: any) => {
    const start = Date.now();
    const reqId = req.headers.get("x-request-id") || crypto.randomUUID();
    let status = 500;
    let errorMessage: string | undefined;
    try {
      const res = await handler(req, ctx);
      status = res.status;
      return res;
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : String(err);
      throw err;
    } finally {
      await recordMetric({
        reqId,
        endpoint: new URL(req.url).pathname,
        method: req.method,
        status,
        durationMs: Date.now() - start,
        errorMessage,
      });
    }
  };
}
```

Aplicar a las API routes top 10 por tráfico. NO es global (Next.js middleware no puede capturar duración fácilmente).

**Acceptance**:
- 10+ rutas exportan handlers wrappeados.
- Tabla `request_metric` se popula con cada request.
- Verificable con `SELECT COUNT(*) FROM request_metric` después de hacer 10 requests.

---

### T-28.4 [L2] — UI `/admin/metrics` (dashboard p50/p95/p99)

**Archivo nuevo**: `apps/web/src/app/[locale]/admin/metrics/page.tsx`
**Endpoint nuevo**: `apps/web/src/app/api/admin/metrics/route.ts`

**Datos a mostrar**:
- Top 10 endpoints por throughput (últimos 7 días)
- p50, p95, p99 por endpoint
- Error rate por endpoint (% status >= 500)
- Throughput por hora (gráfico de líneas — usar `recharts` que ya está en deps)
- Duración promedio últimos 24h vs últimos 7 días

**SQL agregado** (para SQLite — adaptar a PG si aplica):
```sql
SELECT endpoint,
       COUNT(*) as total,
       AVG(duration_ms) as avg_ms,
       MIN(duration_ms) as min_ms,
       MAX(duration_ms) as max_ms,
       SUM(CASE WHEN status >= 500 THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as error_rate
FROM request_metric
WHERE created_at >= ?
GROUP BY endpoint
ORDER BY total DESC LIMIT 10
```

(p50/p95/p99 require window functions — en SQLite usar approximación con `LIMIT/OFFSET` o calcular en JS desde una sample).

**Acceptance**:
- Solo internals.
- Vista renderiza al menos: tabla top 10 endpoints + gráfico throughput.
- Refresh cada 30s o botón manual.

---

### T-28.5 [L2] — UI `/admin/learning-pipeline`

**Archivo nuevo**: `apps/web/src/app/[locale]/admin/learning-pipeline/page.tsx`

**Funcionalidad** (spec en PHASE-21 T-21.4):
- Lista de `learning_proposal` con filtro: type, status, fecha.
- Cada propuesta expandible muestra rationale + diff highlighted.
- Acciones: Approve & Apply / Edit (modal con diff editor) / Reject (modal con razón).
- Tab "Versiones del prompt": historial de `prompt_version` con diff entre versiones consecutivas + botón Rollback.

**Endpoints existentes** (NO recrear):
- `PATCH /api/admin/learning-proposals/[id]` (status update)
- `POST /api/admin/learning-proposals/[id]` (apply con diff opcional)

**Falta crear**:
- `GET /api/admin/learning-proposals` — listar paginado con filtros
- `GET /api/admin/prompt-versions/[fileName]` — historial versiones
- `POST /api/admin/prompt-versions/[id]/rollback` — restaurar versión

**Acceptance**:
- Solo internals.
- Approve aplica diff y crea nueva `prompt_version` (función ya existe: `applier.ts`).
- Rollback restaura versión previa.

---

### T-28.6 [L2] — Mejorar UI `/admin/skill-gaps` (hoy JSON raw)

**Archivo a editar**: `apps/web/src/app/[locale]/admin/skill-gaps/page.tsx` (o crear si no existe)

**Cambios**:
- Reemplazar `<pre>JSON.stringify(...)</pre>` por cards visuales con:
  - Header: `description` + badge `source` + `occurrences` count
  - Body expandible: `userRequestExcerpt` + `ghlEndpointGuess`
  - Acciones: Approve & Scaffold / Reject (con razón) / Mark duplicate
- Al click en "Scaffold" → muestra el código generado en panel a la derecha (read-only) con botón "Copiar TS" + "Copiar test".

**Endpoint existente** (NO recrear):
- `PATCH /api/admin/skill-gaps/[id]` (status update)
- `POST /api/admin/skill-gaps/[id]` (genera scaffold — ya devuelve `{ filename, content, testContent, registryPatch }`)

**Acceptance**:
- 0 JSON crudo visible al usuario.
- Code preview con syntax highlighting (usar `prismjs` o `highlight.js`).
- Botón "Copiar" funciona.

---

### T-28.7 [L2] — Sección "Auto-extraídas" en `/brain` con badge + feedback

**Archivo a editar**: `apps/web/src/app/[locale]/brain/page.tsx`

**Cambios** (spec en PHASE-19 T-19.3):
1. Filtro nuevo en kanban Pending: `Source: All / Manual / Auto-extracted`.
2. Cada lesson card muestra badge:
   - 🤖 **Auto** si tiene `autoMetric` populado (ya viene del endpoint `/api/lessons`)
   - ✋ **Manual** caso contrario
3. Al expandir auto-extracted, mostrar:
   - `closeReason` y `semanticSignals` (de `autoMetric`)
   - Botón extra "Trigger fue incorrecto" → PATCH a `/api/lessons/[id]` con `curatorAction="wrong_trigger"`
4. Banner top: "X lecciones auto-extraídas hoy esperan revisión" (count fetch).

**Endpoint existente** (NO recrear):
- `GET /api/lessons` ya devuelve `autoMetric` field cuando aplica.

**Acceptance**:
- Filter funciona end-to-end.
- Click en "Trigger incorrecto" persiste y oculta la lesson de la cola.
- Banner refleja count real.

---

### T-28.8 [L2] — Split `snapshots/[id]/edit/page.tsx` (856 líneas)

**Archivo monstruo**: `apps/web/src/app/[locale]/snapshots/[id]/edit/page.tsx`

**Strategy** — extraer 5 sub-componentes a `apps/web/src/components/snapshots/`:
1. `FieldEditor.tsx` — edit de custom fields
2. `TagEditor.tsx` — edit de tags
3. `PipelineEditor.tsx` — edit de pipelines + stages
4. `FormEditor.tsx` — edit de forms con campos
5. `KbEditor.tsx` — edit de knowledge base docs

Página principal queda como orchestrator que importa los 5 + maneja state global.

**Reglas**:
- Cada componente < 200 líneas.
- Props tipadas explícitamente (NO `any`).
- Estado global del snapshot vive en la page; los editors emiten `onChange` con el slice modificado.

**Acceptance**:
- Página principal < 200 líneas.
- 5 archivos nuevos en `components/snapshots/`.
- Funcionalidad idéntica (no regresión visible).
- Typecheck verde.

---

### T-28.9 [L1] — Split otros 7 componentes > 200 líneas

Lista (ya identificada en audit):
- `apps/web/src/app/[locale]/snapshots/[id]/page.tsx` (564 líneas) → split tabs + diff viewer
- `apps/web/src/components/chat/chat-interface.tsx` (531 líneas) → extract MessageRenderer.tsx, ToolExecutor.tsx
- `apps/web/src/app/[locale]/brain/page.tsx` (489 líneas) → extract LessonCard.tsx, KanbanColumn.tsx
- `apps/web/src/app/[locale]/settings/page.tsx` (415 líneas) → extract por tab (GhlTab.tsx, MarketingTab.tsx, ProfileTab.tsx)
- `apps/web/src/app/[locale]/admin/health/page.tsx` (306 líneas) → extract StatsGrid.tsx
- `apps/web/src/components/analytics/AnalyticsGrid.tsx` (217 líneas) → extract cell renderers
- `apps/web/src/app/[locale]/admin/tutorials/page.tsx` (229 líneas) → extract TutorialForm.tsx

**Para cada uno**:
- Extraer 1-2 componentes hijos.
- Reducir página principal a < 250 líneas.
- Tipos explícitos en props.

**Acceptance**:
- 7 páginas/componentes refactorizados.
- 8+ componentes nuevos en `apps/web/src/components/`.
- Typecheck verde.

---

### T-28.10 [L1] — Resolver 3 TODOs en `scaffolder.ts`

**Archivo**: `apps/web/src/lib/skill-suggestions/scaffolder.ts`

3 TODOs activos en hot path. Para cada uno:
1. `:18` — TODO sobre scaffold generation. Investigar con `git blame` o el comentario qué falta.
2. `:51` — TODO sobre scopes. Asegurar que `requiredScopes: []` sale en el output con comentario `// TODO verificar contra mcp_config.json`.
3. `:80` — TODO sobre tests. El test stub generado debe usar `vi.fn()` para mock GhlClient.

Si el TODO no se puede resolver concretamente, **convertir en issue GitHub** y reemplazar el comentario con `// Tracked in #NN`.

**Acceptance**:
- 0 TODOs activos sin issue tracking en `scaffolder.ts`.

---

### T-28.11 [L2] — Tests E2E de close-detector (PHASE-19) con 6 fixtures

**Archivo nuevo**: `apps/web/src/lib/auto-lesson/__tests__/close-detector.test.ts`

**Fixtures requeridos** (6 casos):
1. **Cierre explícito** — usuario click "Cerrar caso" → `reason="explicit"`, confidence=1.0
2. **Inactividad 25h** — `lastMessageAt` hace 25 horas → `reason="inactivity"`, confidence>=0.8
3. **Semántico "gracias"** — último user msg es "gracias, perfecto" → `reason="semantic"`, confidence>=0.7
4. **Conversación trivial** — 1 turno con saludo → NO debe cerrar (signal `shouldClose: false`)
5. **Mid tool call** — agente ejecutando, último msg con functionCall pendiente → NO cerrar
6. **Spam** — 10 mensajes idénticos → NO cerrar (confidence < 0.5)

**Plantilla**:
```ts
import { describe, it, expect } from "vitest";
import { detectClose } from "../close-detector";

describe("detectClose heuristic", () => {
  const NOW = new Date("2026-05-05T12:00:00Z");

  it("dispara explicit cuando user marca cierre", () => {
    const signal = detectClose({
      lastMessageAt: new Date("2026-05-05T11:50:00Z"),
      messages: [
        { role: "user", content: "necesito X", createdAt: new Date("2026-05-05T11:00:00Z") },
        { role: "assistant", content: "listo", createdAt: new Date("2026-05-05T11:05:00Z") },
        { role: "user", content: "[CLOSE_CASE]", createdAt: new Date("2026-05-05T11:50:00Z") },
      ],
      now: NOW,
    });
    expect(signal.shouldClose).toBe(true);
    expect(signal.reason).toBe("explicit");
    expect(signal.confidence).toBeGreaterThanOrEqual(0.95);
  });

  // ... resto de fixtures
});
```

**Acceptance**:
- 6 tests pasan.
- Coverage de `close-detector.ts` > 85%.
- Si la heurística necesita ajustes para satisfacer fixtures: hacerlos.

---

### T-28.12 [L1] — Validar y agregar `pino`+`pino-pretty` a dependencies

**Comando**:
```bash
cd app_inteligencia
cat apps/web/package.json | grep -A2 dependencies | grep pino
cat packages/core/package.json | grep pino
```

Si no aparecen:
```bash
cd apps/web && npm install pino pino-pretty
cd ../../packages/core && npm install pino
cd ../.. && npm install
```

**Acceptance**:
- `pino` aparece en dependencies de `apps/web` y `packages/core`.
- `pino-pretty` aparece en deps de `apps/web` (al menos como dev).
- `npm run dev` levanta sin warnings sobre pino faltante.
- `npm run typecheck` verde.

---

## 📦 Definition of Done

- [ ] T-28.1 cleanup console.X completo (grep devuelve 0 en hot paths)
- [ ] T-28.2 `any` < 10 en código no-test
- [ ] T-28.3 middleware metrics activo en 10+ rutas
- [ ] T-28.4 `/admin/metrics` con tabla + gráfico
- [ ] T-28.5 `/admin/learning-pipeline` con review + diff + rollback
- [ ] T-28.6 `/admin/skill-gaps` con UI visual (no JSON raw)
- [ ] T-28.7 `/brain` con sección auto-extraídas + feedback
- [ ] T-28.8 `snapshots/[id]/edit/page.tsx` < 200 líneas (split en 5)
- [ ] T-28.9 7 componentes split a < 250 líneas cada uno
- [ ] T-28.10 0 TODOs activos sin issue en scaffolder
- [ ] T-28.11 6 fixtures de close-detector pasando
- [ ] T-28.12 pino+pino-pretty en dependencies

## 📊 Resumen ejecutivo

| Microtarea | Owner | Tiempo | Bloqueantes |
|---|---|---|---|
| T-28.1 cleanup console | L1 | 1h | — |
| T-28.2 cleanup any | L1 | 1.5h | — |
| T-28.3 metrics middleware | L2 | 2h | — |
| T-28.4 UI metrics | L2 | 3h | T-28.3 |
| T-28.5 UI learning-pipeline | L2 | 3h | — |
| T-28.6 UI skill-gaps | L2 | 2.5h | — |
| T-28.7 brain auto-extraídas | L2 | 2h | — |
| T-28.8 split edit page | L2 | 3h | — |
| T-28.9 split 7 componentes | L1 | 4h | — |
| T-28.10 resolver TODOs | L1 | 1h | — |
| T-28.11 tests close-detector | L2 | 2h | — |
| T-28.12 pino deps | L1 | 15 min | — |

**Total**: ~25 horas (L1: 7.5h, L2: 17.5h).

**Orden recomendado**: T-28.12 → T-28.1 → T-28.10 → T-28.2 → T-28.11 → T-28.3 → T-28.4 → T-28.6 → T-28.7 → T-28.5 → T-28.8 → T-28.9.
