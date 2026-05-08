# MVP Checkpoint Audit - 2026-05-08

## Objetivo

Ordenar la worktree antes del checkpoint del MVP interno, separando lo que debe validarse ahora, lo barato de cerrar, lo medio y lo que queda diferido.

## Inventario por grupo

### MVP core - validar ahora

- Snapshots: catalogo, detalle, customizacion, diff, dry-run, deploy y modal pre-deploy.
- Settings GHL: token por entorno/guardado, cuentas guardadas, no exponer secretos.
- Cases/Brain: lista, detalle, extraccion manual, errores visibles, learning loop.
- Webhooks: ingest queued, backend InsForge, retry cron, admin webhooks.
- Health/Ready: checks de db, Gemini, Groq/OpenRouter opcionales, GHL e InsForge.

Estado: implementado. Requiere gates completos y smoke local.

### Infra/deploy - validar ahora

- Vercel prebuilt workflow.
- Vercel project `inteligencia-crm-web` con root `apps/web`.
- Node 24.x, build monorepo, cron config.
- InsForge/Postgres progressive backend.
- Docs de envs y secretos.

Estado: implementado/documentado. Requiere Vercel Protection + envs reales fuera del repo.

### Features recientes - validar ahora

- Phase 33: `ActiveClientCard`, saved locations, deploy preview modal, admin deployments.
- Phase 25 parcial: metrics middleware y admin metrics.
- AI multi-provider: Gemini default, Groq/OpenRouter fallback para generacion simple.
- Chat error toast.

Estado: implementado. Requiere smoke visual/manual en rutas nuevas.

### Deuda residual - clasificada

- T-ROB-05: traduccion editorial incremental. Diferir.
- T-ROB-06: logs residuales. Cerrado como clasificacion, no como limpieza total.
- Lint warnings: no bloqueantes mientras haya 0 errors.
- TODOs activos: 5 ocurrencias, ver `TODO-LOGS-ROBUSTEZ-2026-05-08.md`.
- Vulnerabilidades moderadas: diferir si el fix implica breaking changes.

## Clasificacion por costo/contexto

### Validar ahora

- `npm run test --workspace=web -- snapshots settings-ghl webhooks cases text-generation health-ready cron-auto-lesson`
- `npm run smoke:navigation`
- `npm run typecheck`
- `npm run lint --workspace=web`
- `npm run test --workspace=@inteligencia/core`
- `npm run test --workspace=web`
- `npm run validate:visual`
- `npm run build:web`
- `npm audit --audit-level=critical`
- `/api/health` y `/api/ready` locales.

### Tareas baratas

- Mantener `PLAN.md`, `STATE.md` y roadmap manual sincronizados.
- Guardar evidencia del smoke humano en `docs/ops/mvp-manual-roadmap.md`.
- Clasificar logs/TODOs sin limpiar todo.
- Confirmar lista de archivos nuevos para checkpoint.

### Tareas medias

- Reducir warnings de lint por imports no usados.
- Reemplazar `console.error` client-side por toast/logger donde aplique.
- Ampliar tests focales para Phase 33 si aparece regresion.

### Diferir

- Streaming SSE del chat.
- OAuth real GHL.
- Portal multi-cliente externo.
- InsForge Auth.
- Reporting avanzado/exportaciones.
- Limpieza total de TODOs del scaffolder.

## Archivos nuevos que deben entrar al checkpoint

- `.github/workflows/vercel-prebuilt.yml`
- `apps/web/drizzle/*`
- `apps/web/src/app/[locale]/admin/deployments/page.tsx`
- `apps/web/src/app/[locale]/admin/metrics/page.tsx`
- `apps/web/src/app/api/admin/deployments/route.ts`
- `apps/web/src/app/api/admin/metrics/route.ts`
- `apps/web/src/app/api/cron/learning-collector/route.ts`
- `apps/web/src/app/api/cron/learning-proposer/route.ts`
- `apps/web/src/app/api/settings/ghl/saved/route.ts`
- `apps/web/src/app/api/settings/ghl/saved/[id]/route.ts`
- `apps/web/src/components/layout/ActiveClientCard.tsx`
- `apps/web/src/components/snapshots/deploy-preview-modal.tsx`
- `apps/web/src/lib/__tests__/text-generation.test.ts`
- `apps/web/src/lib/data/*`
- `apps/web/src/lib/db/query-helpers.ts`
- `apps/web/src/lib/insforge/client.ts`
- `apps/web/src/lib/text-generation.ts`
- `apps/web/src/lib/validate-request.ts`
- `apps/web/src/lib/webhooks/backend.ts`
- `apps/web/tailwind.config.js`
- `docs/HANDOFF-OPUS-TO-CODEX-2026-05-08.md`
- `docs/INSFORGE-MIGRATION-BLOCKER.md`
- `docs/ops/mvp-manual-roadmap.md`
- `docs/ops/vercel-prebuilt.md`
- `plans/PHASE-29-tech-debt-resolution.md`
- `plans/PHASE-30-production-go-live.md`
- `plans/PHASE-31-incident-response-runbook.md`
- `plans/PHASE-32-customer-onboarding.md`
- `plans/PHASE-33-internal-launch-mvp.md`
- `qa/vercel-deploy-audit-2026-05-07.md`

## Riesgos antes de preview

- Preview no debe usarse con datos reales hasta activar Vercel Protection.
- `sqlite.db` aparece modificado; revisar si debe commitearse o regenerarse antes del checkpoint.
- La worktree tiene cambios extensos; hacer checkpoint unico solo despues de gates verdes.
- Algunos checks visuales de Phase 33 requieren interaccion humana con GHL real.

## Validacion ejecutada

- [pass] `npm run test --workspace=web -- snapshots settings-ghl webhooks cases text-generation health-ready cron-auto-lesson`
- [pass] `npm run smoke:navigation` (28/28)
- [pass] `npm run typecheck`
- [pass] `npm run lint --workspace=web` (0 errores, 74 warnings)
- [pass] `npm run test --workspace=@inteligencia/core` (103 tests)
- [pass] `npm run test --workspace=web` (81 tests)
- [pass] `npm run validate:visual`
- [pass] `npm run build:web`
- [pass] `npm audit --audit-level=critical` (sin criticas; quedan moderadas)
- [pass] `/api/health` local 200
- [pass] `/api/ready` local 200
- [pass] Rutas locales por HTTP: `/es`, `/es/tools/web-builder`, `/es/snapshots/gimnasios`, `/es/settings`, `/es/cases`, `/es/brain`, `/es/admin/health`, `/es/admin/deployments`, `/es/admin/metrics`, `/es/admin/webhooks`.
- [pass] Browser local sin error visible ni errores de consola locales en `/es/tools/web-builder`, `/es/admin/deployments`, `/es/admin/metrics`, `/es/admin/webhooks` y `/es/snapshots/gimnasios`.

## Fixes minimos durante validacion

- `apps/web/src/app/api/admin/deployments/route.ts`: tipado explicito de rows para que `next build` no infiera `unknown`.
- `apps/web/src/app/api/settings/ghl/saved/route.ts`: tipado explicito de saved locations para `queryAll`.
- `apps/web/src/app/api/admin/metrics/route.ts`: removal de import no usado.

## Resultado esperado

La worktree queda lista para checkpoint tecnico local. La produccion sigue bloqueada hasta Vercel Protection, envs reales y smoke preview.
