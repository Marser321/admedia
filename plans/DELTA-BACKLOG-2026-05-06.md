# Delta Backlog 2026-05-06

Backlog operativo para estabilizar y auditar el delta de Phase 26/27/28.

## T-DELTA-01 [L1] Fix build syntax/imports

- **Estado**: done.
- **Archivos**: `apps/web/src/hooks/use-snapshot-dry-run.ts`, `apps/web/src/components/ui/table.tsx`, `apps/web/src/app/[locale]/layout.tsx`, `apps/web/src/components/ui/select.tsx`, `apps/web/src/i18n/request.ts`.
- **Implementacion esperada**: corregir sintaxis TS/JSX, import de globals, select UI faltante y contrato `next-intl`.
- **Out of scope**: redisenar admin UI o cambiar flujos de analytics.
- **Verificacion literal**: `npm run build:web`.

## T-DELTA-02 [L1] Fix test DB schema drift

- **Estado**: done.
- **Archivos**: `apps/web/__tests__/multi-tenant/setup.ts`.
- **Implementacion esperada**: asegurar que SQLite in-memory incluya tablas nuevas (`webhook_event`, `snapshot_draft`, `skill_suggestion`, `security_event`) reutilizando `ensureAppSchema(sqlite)`.
- **Out of scope**: migraciones productivas o cambios de schema.
- **Verificacion literal**: `npm run test --workspace=web`.

## T-DELTA-03 [L1] Mock/isolate webhook route tests

- **Estado**: done.
- **Archivos**: `apps/web/__tests__/api/webhooks-ghl.test.ts`, `apps/web/src/lib/webhooks/dispatcher.ts`.
- **Implementacion esperada**: testear firma/respuesta HTTP sin depender de DB real; corregir timestamps del dispatcher a `Date`.
- **Out of scope**: audit e2e contra GHL real.
- **Verificacion literal**: `npm run test --workspace=web -- webhooks`.

## T-DELTA-04 [L1] Reconcile PLAN/STATE phase status

- **Estado**: done.
- **Archivos**: `STATE.md`, `PLAN.md`, `docs/audits/AUDIT-DELTA-2026-05-06.md`, `plans/DELTA-BACKLOG-2026-05-06.md`.
- **Implementacion esperada**: una sola fase activa, Phase 27/28 no marcadas cerradas si tienen tareas `todo`, Phase 26 reconciliada segun el estado vigente del delta.
- **Out of scope**: reescribir todos los planes historicos.
- **Verificacion literal**: revisar que `STATE.md`, `PLAN.md` y este backlog no se contradigan.

## T-DELTA-05 [L2] Audit Phase 26 webhooks end-to-end

- **Estado**: done.
- **Archivos**: `apps/web/src/app/api/webhooks/ghl/route.ts`, `apps/web/src/lib/webhooks/dispatcher.ts`, `apps/web/src/lib/webhooks/handlers/*`, `apps/web/src/app/api/cron/webhooks/retry/route.ts`, `apps/web/src/app/[locale]/admin/webhooks/page.tsx`.
- **Implementacion esperada**: validar firma, persistencia, ACK rapido, retry, fallback handler, errores y multi-tenant por `locationId`.
- **Cierre aplicado**: JSON invalido devuelve `400`; `location.id` alternativo cubierto; dispatcher aislable en tests; handlers sin `any`; retry cron tipado y probado con auth/lote/resumen.
- **Out of scope**: agregar proveedores de webhooks nuevos.
- **Verificacion literal**: `npm run test --workspace=web -- webhooks`, `npm run test --workspace=web`, `npm run build:web`, `npm run smoke:navigation`.

## T-DELTA-06 [L2] Audit Phase 27 i18n/dark/a11y coverage

- **Estado**: done.
- **Archivos**: `apps/web/src/app/[locale]/**`, `apps/web/src/i18n/*`, `apps/web/messages/*.json`, componentes layout/theme.
- **Implementacion esperada**: listar keys faltantes, rutas sin provider, dark mode incompleto, labels/focus/keyboard gaps.
- **Cierre aplicado**: `ThemeProvider` activo, toggle dark mode, sidebar locale-aware, landmark principal, dropdowns con ARIA basico y audit residual documentado.
- **Out of scope**: traduccion completa editorial de toda la app si no bloquea flujo.
- **Verificacion literal**: `npm run build:web`, `npm run smoke:navigation`, auditoria a11y focal.

## T-DELTA-07 [L2] Audit Phase 28 analytics coverage

- **Estado**: done.
- **Archivos**: `apps/web/src/app/[locale]/admin/page.tsx`, `apps/web/src/components/analytics/*`, `apps/web/src/app/api/admin/stats*`.
- **Implementacion esperada**: validar filtros, rangos, datos vacios, errores API, multi-tenant y estados loading/error.
- **Cierre aplicado**: tipos explicitos, estados vacios/error, key i18n faltante, query de fechas ms corregida, schema de test `skill_usage_metric` y tests de trends.
- **Out of scope**: nuevo modelo analitico o dashboards de negocio adicionales.
- **Verificacion literal**: tests focales web y smoke de `/es/admin`.

## T-DELTA-08 [L1] Run navigation smoke after baseline green

- **Estado**: done.
- **Archivos**: `scripts/navigation-smoke.ts`, `apps/web/src/proxy.ts`, `apps/web/src/app/[locale]/layout.tsx`.
- **Implementacion esperada**: smoke sobre rutas localizadas, proxy con RBAC locale-aware, providers runtime para `next-intl` y `nuqs`.
- **Out of scope**: Playwright visual profundo.
- **Verificacion literal**: `npm run smoke:navigation`.
