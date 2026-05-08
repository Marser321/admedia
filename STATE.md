# STATE

## Foco Actual

- **Fase activa**: Robustez de Producto 2026-05-06.
- **Objetivo**: dejar la consola interna V1 lista para checkpoint y preview Vercel con flujos core robustos, Phase 33 clasificada y deuda residual controlada.
- **Micro-tarea actual**: validar gates completos y rutas nuevas; queda T-ROB-05 como deuda editorial residual.

## Baseline Actual (2026-05-06, post Stabilization Delta)

- [pass] `npm run typecheck`
- [pass] `npm run test --workspace=@inteligencia/core`
- [pass] `npm run test --workspace=web`
- [pass] `npm run validate:visual`
- [pass] `npm run build:web`
- [pass] `npm run test --workspace=web`
- [pass] `npm run test --workspace=web -- webhooks`
- [pass] `npm run test --workspace=web -- snapshots`
- [pass] `npm run smoke:navigation`

## Stabilization Delta 2026-05-06

- [done] T-DELTA-01: fix build syntax/imports en dry-run, table, locale layout y select UI.
- [done] T-DELTA-02: fix drift de schema en DB SQLite de tests con `ensureAppSchema`.
- [done] T-DELTA-03: aislar tests del webhook GHL route mockeando dispatcher async.
- [done] T-DELTA-04: reconciliar `STATE.md`, `PLAN.md` y audit/backlog delta.
- [done] T-DELTA-05: auditar Phase 26 webhooks end-to-end.
- [done] T-DELTA-06: auditar Phase 27 i18n/dark/a11y coverage.
- [done] T-DELTA-07: auditar Phase 28 analytics coverage.
- [done] T-DELTA-08: smoke navegable actualizado a rutas localizadas `/{locale}`.
- [done] T-ROB-01: QA visual con datos reales en rutas core. Se corrigio hydration mismatch del toggle de tema y se abrio T-ROB-07 para polish accesible en cases.
- [done] T-ROB-02: snapshots UI robustecido; rutas localizadas, estados de error visibles en catalogo/diff/deploy/audit y tipos minimos en deploy/drift.

## Estado de Fases Recientes

- **Backlog de Pulido**: T-PUL-01 a T-PUL-24 completados.
- **Phase 26 Webhooks**: audit e2e local cerrado; firma, JSON invalido, persistencia, dispatcher, retry y smoke cubiertos.
- **Phase 27 i18n/Dark/A11y**: base tecnica cerrada; theme provider, toggle dark, sidebar localizado y dropdowns accesibles. Traduccion editorial completa queda como residual.
- **Phase 28 Analytics**: cobertura base cerrada; `/es/admin`, stats/trends, filtros, empty/error states y smoke validados.

## Artefactos

- Audit delta: `docs/audits/AUDIT-DELTA-2026-05-06.md`
- Audit i18n/a11y: `docs/audits/AUDIT-I18N-A11Y-DELTA-2026-05-06.md`
- Audit analytics: `docs/audits/AUDIT-ANALYTICS-DELTA-2026-05-06.md`
- Audit robustez producto: `docs/audits/AUDIT-ROBUSTEZ-PRODUCTO-2026-05-06.md`
- Audit checkpoint MVP: `docs/audits/MVP-CHECKPOINT-AUDIT-2026-05-08.md`
- Audit logs/TODOs residual: `docs/audits/TODO-LOGS-ROBUSTEZ-2026-05-08.md`
- Hoja de ruta manual MVP: `docs/ops/mvp-manual-roadmap.md`
- QA producto: `qa/PRODUCT-QA-2026-05-06.md`
- Backlog delta: `plans/DELTA-BACKLOG-2026-05-06.md`
- Backlog robustez: `plans/ROBUSTEZ-BACKLOG-2026-05-06.md`
- Backlog pulido previo: `plans/PULIDO-BACKLOG-2026-05-06.md`

## Next

- Ejecutar gates completos y validar rutas nuevas locales antes de checkpoint.
- Preparar preview Vercel con Vercel Protection activa y envs reales de Preview/Production.
- Ejecutar T-ROB-05 si se quiere cerrar traduccion editorial antes de promover produccion.

## 2026-05-08 06:45

- [done] Cierre V1 consola interna: `AUTH_BACKEND=internal` con `ACCESS_PROTECTION=vercel`, operador interno y fallback NextAuth documentado.
- [done] Build Vercel desbloqueado: `admin/health`, `action-logs`, `skill-gaps`, `chat`, `auto-lesson` y `lessons/extract` quedaron compatibles con `next build`.
- [done] Webhooks GHL ajustados a cola/cron: `/api/webhooks/ghl` persiste `pending` y `/api/cron/webhooks/retry` queda como worker confiable.
- [done] Telegram aislado fuera del workspace web V1; `npm audit --audit-level=critical` ya no bloquea por vulnerabilidades criticas del adaptador.
- [pass] `npm run typecheck`, `npm run lint --workspace=web`, `npm run test --workspace=@inteligencia/core`, `npm run test --workspace=web`, `npm run validate:visual`, `npm run build:web`, `npm run smoke:navigation`.
- [pending] Antes de usar datos reales: activar Vercel Protection en `inteligencia-crm-web` y configurar envs Production/Preview.

## 2026-05-08 07:20

- [done] T-ROB-03: cases/brain learning loop con errores visibles recuperables, detalle de caso con feedback para extraccion de leccion y navegacion localizada.
- [done] T-ROB-04: settings GHL interno muestra estado `env/stored`, no re-expone token tras guardar y conserva el contrato `/api/settings/ghl/current`.
- [done] T-ROB-07: contador de `/es/cases` separado semanticamente del `h1`.
- [done] Worktree preparada para checkpoint: `.gitignore` cubre logs/pids locales del dev server; los pids locales no versionables fueron removidos cuando no estaban bloqueados.
- [pass] Gates completos tras esta rebanada: focales `cases settings-ghl webhooks snapshots`, typecheck, lint, core/web tests, visual validation, build web, smoke navigation, `/api/health`, `/api/ready` y audit critical.
- [pending] Revisar preview Vercel con Protection activa y envs reales.

## 2026-05-08 07:59

- [done] Capa IA multi-proveedor para generacion simple: Gemini sigue como default, Groq/OpenRouter quedan como fallback opcional para background text generation.
- [done] Tareas migradas a generador texto: auto-lesson, manual lesson extraction, learning proposer, skill gap detector y daily briefing.
- [note] Chat principal con tools GHL, function declarations y embeddings siguen en Gemini para no romper el MVP operativo.
- [pass] `npm run test --workspace=web -- text-generation health-ready cron-auto-lesson`, `npm run lint --workspace=web`, `npm run test --workspace=web`, `npm run build:web`, `npm run typecheck`, `npm run test --workspace=@inteligencia/core`.

## 2026-05-08 08:20

- [done] Auditoria de checkpoint MVP creada: core, infra/deploy, Phase 33, IA multi-provider y deuda residual quedaron clasificados por costo/contexto.
- [done] T-ROB-06 cerrado como clasificacion de logs/TODOs: 16 `console.*` runtime no test/no smoke/no seed y 5 `TODO:` reales, todos no bloqueantes para MVP.
- [done] Gates completos ejecutados para checkpoint: focales, smoke navigation, typecheck, lint, core/web tests, visual validation, build web y audit critical.
- [done] Fix minimo de build en rutas Phase 33: tipado explicito en `admin/deployments` y `settings/ghl/saved`; cleanup de import no usado en `admin/metrics`.
- [pass] Runtime local: `/api/health` 200 y `/api/ready` 200.
- [pass] Rutas locales revisadas por HTTP: `/es`, `/es/tools/web-builder`, `/es/snapshots/gimnasios`, `/es/settings`, `/es/cases`, `/es/brain`, `/es/admin/health`, `/es/admin/deployments`, `/es/admin/metrics`, `/es/admin/webhooks`.
- [pass] Browser local: `/es/tools/web-builder`, `/es/admin/deployments`, `/es/admin/metrics`, `/es/admin/webhooks` y `/es/snapshots/gimnasios` sin error visible ni errores de consola locales.
- [note] `npm run lint --workspace=web` queda en 0 errores / 74 warnings. `npm audit --audit-level=critical` pasa; quedan vulnerabilidades moderadas no bloqueantes.
- [ready] Worktree lista para checkpoint tecnico local. Preview Vercel sigue bloqueado hasta Protection activa y envs reales cargadas.
