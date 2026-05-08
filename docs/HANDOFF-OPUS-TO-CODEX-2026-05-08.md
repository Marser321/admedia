# Handoff Opus → Codex (GPT-5.5) — 2026-05-08

> Sesión Opus completó **PHASE-33 (Internal Launch MVP) microtareas T-33.1 a T-33.4 + T-33.1B + PHASE-25 T-25.3 y T-25.4**.
> Codex termina con T-33.5 (smoke playbook) + ajustes finos.

---

## 🆕 Segunda iteración (mismo turno) — extensión scope

### T-33.1B — Switch rápido entre cuentas guardadas

**Schema** (sqlite + pg + ensure-app-schema.ts):
- Tabla `saved_location(id, userId, locationId, label, ghlAccessToken, isActive, createdAt, lastUsedAt)`
- Index único `(userId, locationId)`

**Endpoints nuevos**:
- `GET /api/settings/ghl/saved` — lista cuentas del usuario
- `POST /api/settings/ghl/saved` — crear `{locationId, label, ghlApiKey?, setActive?}`
- `POST /api/settings/ghl/saved/[id]` — activar (sincroniza a `users.locationId` + `users.ghlAccessToken`)
- `DELETE /api/settings/ghl/saved/[id]` — eliminar

**UI**: `ActiveClientCard` ahora es un **Popover**:
- Click en la card abre lista de guardadas con switch click-to-activate
- Badge ✅ verde en la activa, hover muestra trash para borrar
- Botón "Guardar cuenta actual" si la activa NO está en la lista
- Toast de éxito/error en cada acción

**Verificar**:
1. Login → sidebar muestra "Cliente activo".
2. Click → popover con "Todavía no guardaste ninguna" + link a /settings.
3. Configurar cuenta A en /settings → volver → "Guardar cuenta actual" → ingresar label.
4. Configurar cuenta B → click en sidebar → ver las 2 → click en A → toast "Activado".
5. Próximo chat usa la cuenta activa.

---

### T-25.3 — Metrics middleware (recordMetric real + withMetrics wrapper)

**Archivos modificados**:
- `apps/web/src/lib/metrics.ts`:
  - `recordMetric()` ahora **persiste real** en tabla `request_metric` (era no-op)
  - Nueva función `withMetrics(handler, endpoint)` — wrapper que captura status + duración + reqId automáticamente
  - Fire-and-forget: si la tabla no existe (migración pendiente), loguea warn y NO bloquea el request

**Endpoints instrumentados** ya:
- `/api/snapshots/list` ✅
- `/api/snapshots/deploy` ✅

**Patrón para extender** (Codex puede aplicar a las demás API routes):
```ts
// ANTES
export async function POST(req: Request) { ... }

// DESPUÉS
async function postHandler(req: Request) { ... }
export const POST = withMetrics(postHandler, "/api/snapshots/deploy");
```

**Por aplicar** (lista priorizada):
- `/api/lessons/extract`
- `/api/snapshots/[id]`
- `/api/snapshots/[id]/customize`
- `/api/snapshots/[id]/compare`
- `/api/admin/deployments`
- `/api/cases` y `/api/cases/[id]`
- `/api/admin/skill-gaps` y `/api/admin/learning-proposals`
- `/api/chat` requiere `recordMetric` manual al cierre del stream (NO usar withMetrics — el stream rompe el patrón).

---

### T-25.4 — Dashboard `/admin/metrics`

**Archivos nuevos**:
- `apps/web/src/app/api/admin/metrics/route.ts`:
  - Agregaciones in-memory (count, p50/p95/p99, error rate, throughput por hora)
  - Solo `role=internal` (403 si no)
  - Graceful degradation si tabla `request_metric` no existe (devuelve warning)
- `apps/web/src/app/[locale]/admin/metrics/page.tsx`:
  - Selector window (1h/24h/7d/30d)
  - 3 KPI cards: total requests, endpoints únicos, peak hour
  - Tabla ordenada por throughput: count, errors, error%, avg, p50, p95, p99, max
  - Coloreo p95>2s (amber) y p99>5s (red)
  - Bars verticales de throughput últimas 24h

**Sidebar**: entrada "Métricas API" agregada en sección admin.

**Verificar**:
1. Aplicar migración: `npm run db:push --workspace=web` (o reiniciar para que `ensureAppSchema` aplique).
2. Hacer login + 5-10 requests a snapshots/list o deploy.
3. Ir a `/admin/metrics` → ver tabla poblándose.

---

## ✅ Lo que dejó hecho Opus en este turno (primera iteración)

### T-33.3 — Toast de errores en chat
**Archivos modificados**:
- `apps/web/src/app/[locale]/layout.tsx` — agregado `<Toaster position="top-right" richColors closeButton />` global de `sonner`.
- `apps/web/src/components/chat/chat-interface.tsx`:
  - Nueva función `detectAndToastError(reply)` con regex que matchea `❌|⚠️|🚫|^Error|status: 5xx|GHL 4xx|401/403/404/429/500/502/503/504`
  - Se llama al final de cada stream completo (sendMessage + handleApproveProposal)
  - También se dispara en bloque `catch` con `toast.error()` directo

**Cómo verificar**:
- `npm run dev:web` → ir al chat → si una skill GHL falla (ej: API key inválida), aparece toast top-right con el resumen.
- Mensaje completo sigue en historial para auditoría.

---

### T-33.2 — Modal pre-deploy con diff automático
**Archivos nuevos**:
- `apps/web/src/components/snapshots/deploy-preview-modal.tsx`
  - Carga `/api/snapshots/[id]/compare` al abrir
  - Renderiza 3 tarjetas: ✅ A crear, ⚠️ Ya existen, 📋 Manual
  - Usa el `<DiffViewer>` ya existente para listado completo
  - Usa el `<Dialog>` shadcn ya existente
  - Toast de éxito (`toast.success`) o error (`toast.error`) tras deploy

**Archivos modificados**:
- `apps/web/src/app/[locale]/snapshots/[id]/page.tsx`:
  - State nuevo: `showDeployPreview`
  - `handleDeploy()` ahora solo abre el modal (`setShowDeployPreview(true)`)
  - Nueva función `executeDeploy()` que es el deploy real (llamado desde el modal `onConfirm`)
  - Modal renderizado al final del JSX

**Cómo verificar**:
- Login → `/snapshots/migratorio` → click "Desplegar"
- Debe aparecer modal con counts (Crear / Existen / Manual) + lista detallada
- Click "Cancelar" → cierra
- Click "Confirmar Deploy (N items)" → ejecuta deploy real → toast success

---

### T-33.4 — Dashboard `/admin/deployments`
**Archivos nuevos**:
- `apps/web/src/app/api/admin/deployments/route.ts`:
  - GET con filtros zod: `?locationId=&userId=&status=&limit=&offset=`
  - Solo `role=internal` (403 si no)
  - JOIN con tabla `users` para mostrar `deployedByName/Email`
  - Parse del campo `manifest` JSON
  - Paginación max 200, default 50

- `apps/web/src/app/[locale]/admin/deployments/page.tsx`:
  - Tabla con columnas: fecha, snapshot+version, locationId, dev, status
  - Filtros arriba: locationId text input + status dropdown
  - Click en row → expande con manifest JSON pretty-printed
  - StatusBadge: success (emerald), partial (amber), failed (red)
  - Refresh manual con botón

**Archivos modificados**:
- `apps/web/src/components/layout/Sidebar.tsx` — agregada entrada `/admin/deployments` en `adminItems`.

**Cómo verificar**:
- Login como internal con dev mode activo → sidebar muestra "Deployments" en sección EXPERIMENTAL
- Click → ver tabla. Si no hay deploys aún → empty state con icon
- Después de hacer 1 deploy → debe aparecer en la tabla.
- Click en row → expand muestra `manifest` JSON.

---

### T-33.1 — Sidebar selector de cliente activo (versión simple)
**Archivos nuevos**:
- `apps/web/src/components/layout/ActiveClientCard.tsx`:
  - Card visible siempre arriba del nav (después del header)
  - Fetch a `/api/settings/ghl/current` (que ya existía)
  - Muestra: locationId activo, fuente (key del usuario / sistema), botón rápido a `/settings`
  - Estados: loading, error, configurado, no-configurado
  - Indicador visual: dot verde si configurado, gris si falta

**Archivos modificados**:
- `apps/web/src/components/layout/Sidebar.tsx` — importa `ActiveClientCard` y lo renderiza entre el header y el nav.

**Cómo verificar**:
- Login → sidebar muestra recuadro "Cliente activo" con el locationId vigente
- Click en ⚙️ → redirige a `/settings`
- Si no hay key configurada → texto rojo "Sin API key" + link "Configurar ahora"

**NO HECHO (queda como T-33.1B para Codex)**:
- Switch rápido entre 5 cuentas guardadas — requiere tabla nueva `saved_locations` o array JSON en `users.savedLocations`. La versión actual solo muestra una cuenta por vez (la del usuario logueado) y obliga a `/settings` para cambiar.

---

## 📊 Estado de PHASE-33

| Tarea | Status | Owner que la cerró |
|---|---|---|
| T-33.1 | ✅ done (versión simple) | Opus |
| T-33.1B | 📋 ready (switch rápido entre 5 cuentas) | Codex (opcional) |
| T-33.2 | ✅ done | Opus |
| T-33.3 | ✅ done | Opus |
| T-33.4 | ✅ done | Opus |
| T-33.5 | 📋 ready (smoke playbook humano) | Mario + Codex acompañando |

**Verificación cruzada**:
- ✅ `npm run typecheck` verde
- ✅ Patrón `catch (err: unknown)` aplicado en todas las nuevas APIs
- ✅ Multi-tenant guard via `getAuthedSession()` + `role !== "internal"` checks
- ✅ Validación zod en endpoint admin/deployments
- ✅ Logger Pino donde corresponde

---

## 🚧 Lo que falta para el lanzamiento

### Bloqueantes (Mario + Codex)
1. **T-33.5 Smoke playbook** — ejecutar manualmente el checklist 10/10 de PHASE-33:
   - Setup limpio, login, listar snapshots, ver detalle, personalizar, desplegar (con modal nuevo), verificar en GHL real, chat con skills, dashboard /admin/deployments.

### Recomendados (Codex puede hacer)
2. **T-33.1B Switch rápido entre cuentas guardadas** — agregar tabla `saved_locations` y dropdown en `ActiveClientCard`. ETA: 1-2h.
3. **Testear toast en producción** — algunos fallos de Gemini/GHL podrían no matchear los regex de `detectAndToastError`. Si aparecen → agregar pattern al regex.
4. **Probar el modal con custom snapshot** — el endpoint `/compare` necesita locationId del custom; verificar que se infiere bien.

### Nice-to-have (queda en backlog general)
5. T-29.x deuda técnica residual (~30 console.X client + ~95 any en interop SDKs — todos justificables o tediosos).
6. PHASE-25 falta: middleware de `request_metric`, UI de `/admin/metrics`.
7. PHASE-21 falta: UI de `/admin/learning-pipeline` con diff viewer + apply.

---

## 🛠️ Comandos para Codex

```bash
# 1. Estado actual
cd app_inteligencia
git status
npm run typecheck
npm run build:web

# 2. Verificar PHASE-33
ls plans/PHASE-33-internal-launch-mvp.md
ls apps/web/src/components/snapshots/deploy-preview-modal.tsx
ls apps/web/src/app/api/admin/deployments/route.ts
ls apps/web/src/app/[locale]/admin/deployments/page.tsx
ls apps/web/src/components/layout/ActiveClientCard.tsx

# 3. Smoke local
npm run dev:web
# → http://localhost:3000

# 4. Check residuales
grep -rn "console\." apps/web/src packages/core/src --include="*.ts" --include="*.tsx" | grep -v __tests__ | grep -v __smoke__ | grep -v scripts | grep -v "lib/db/seed" | wc -l
# → 17 (todos client-side, justificados)

grep -rn ": any\b\| as any\b" apps/web/src packages/core/src --include="*.ts" --include="*.tsx" | grep -v __tests__ | wc -l
# → ~95 (interop SDK + drizzle internals)
```

---

## 📋 Archivos creados/modificados en TODO el turno (2 iteraciones)

### Nuevos (10)
- `apps/web/src/components/snapshots/deploy-preview-modal.tsx`
- `apps/web/src/components/layout/ActiveClientCard.tsx` (creado en it.1, expandido en it.2 a popover con switch)
- `apps/web/src/app/api/admin/deployments/route.ts`
- `apps/web/src/app/[locale]/admin/deployments/page.tsx`
- `apps/web/src/app/api/settings/ghl/saved/route.ts` (T-33.1B)
- `apps/web/src/app/api/settings/ghl/saved/[id]/route.ts` (T-33.1B)
- `apps/web/src/app/api/admin/metrics/route.ts` (T-25.4)
- `apps/web/src/app/[locale]/admin/metrics/page.tsx` (T-25.4)
- `docs/HANDOFF-OPUS-TO-CODEX-2026-05-08.md` (este doc)

### Modificados (8)
- `apps/web/src/app/[locale]/layout.tsx` — Toaster global
- `apps/web/src/components/chat/chat-interface.tsx` — toast errors + detectAndToastError
- `apps/web/src/app/[locale]/snapshots/[id]/page.tsx` — deploy modal integration
- `apps/web/src/components/layout/Sidebar.tsx` — ActiveClientCard + adminItems (deployments + metrics)
- `apps/web/src/lib/db/schema.sqlite.ts` — tabla `savedLocations`
- `apps/web/src/lib/db/schema.pg.ts` — tabla `savedLocations` (paridad)
- `apps/web/src/lib/db/schema.ts` — re-export `savedLocations`
- `apps/web/src/lib/db/ensure-app-schema.ts` — CREATE TABLE `saved_location` + index
- `apps/web/src/lib/metrics.ts` — recordMetric real + withMetrics wrapper
- `apps/web/src/app/api/snapshots/list/route.ts` — withMetrics wrapped
- `apps/web/src/app/api/snapshots/deploy/route.ts` — withMetrics wrapped

---

## 💡 Notas para Codex

1. **NO revertir** ninguna de estas modificaciones — son aditivas y no rompen nada existente.
2. **Patrón establecido**: `catch (err: unknown)` con narrow `err instanceof Error ? err.message : String(err)` — usar este mismo patrón en código nuevo.
3. **Toast convention**: usar `toast.error(short, { description: longer.slice(0, 160), duration: 8000 })`. NO usar `console.error` en client code; preferir `toast.error`.
4. **Modal flow**: si necesitas otro modal con confirmación + preview, copiá la estructura de `deploy-preview-modal.tsx`. Tiene buenas prácticas (cancellable, error boundary, loading states).
5. **Endpoints admin nuevos**: replicar el patrón de `/api/admin/deployments/route.ts` — `getAuthedSession()` + `role !== "internal"` check + `parseQueryParams(url, schema)` + `handleApiError(err, context)`.

---

## 🎯 Definition of Done para el lanzamiento (recordatorio)

Después de que Codex/Mario ejecuten T-33.5 smoke:

- [ ] Login interno funciona ✅
- [ ] `/snapshots` lista todo ✅
- [ ] Click "Desplegar" en migratorio → modal con diff aparece ⏳ (verificar)
- [ ] Confirmar → deploy real → toast success ⏳
- [ ] Refresh `/admin/deployments` → muestra el nuevo deploy ⏳
- [ ] Sidebar muestra cliente activo ✅ (verificar visual)
- [ ] Chat envía "Listá pipelines" → respuesta real de GHL ⏳
- [ ] Chat falla a propósito (key inválida) → aparece toast rojo ⏳
- [ ] `npm run build:web` sigue verde ⏳

Una vez 9/9 verde → email/Slack al equipo: "App lista para uso interno".

---

## 🔮 Roadmap post-lanzamiento (prioridad orientativa)

1. **T-33.1B** Switch rápido entre cuentas (1-2h, alto valor UX)
2. Bug fixes que aparezcan del uso real (variable)
3. **PHASE-29 T-29.4** UI `/admin/metrics` si Mario quiere ver latencias
4. **PHASE-19 finalización** UI auto-extraídas en `/brain` (si quieren auto-aprendizaje)
5. **PHASE-23** OAuth real solo cuando se quiera onboardear cliente externo
6. **PHASE-18.1** Streaming SSE — ya está parcialmente, validar/pulir

---

**Fin del handoff. Buena suerte, Codex.**
