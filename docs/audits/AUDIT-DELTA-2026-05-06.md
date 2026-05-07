# Audit Delta 2026-05-06

## Summary

Se detecto drift entre documentacion y estado real: Phase 26/27/28 estaban marcadas como cerradas o avanzadas, pero el baseline habia quedado roto por implementaciones parciales. Este delta estabilizo build, tests, rutas localizadas, runtime i18n/nuqs y smoke navegable.

## Baseline Inicial

- [pass] `npm run typecheck`
- [pass] `npm run test --workspace=@inteligencia/core`
- [fail] `npm run test --workspace=web`
- [fail] `npm run build:web`

## Errores Detectados

### Build

- `apps/web/src/hooks/use-snapshot-dry-run.ts`: `interface DiffResult` quedo sin cierre correcto.
- `apps/web/src/components/ui/table.tsx`: spreads JSX escritos como `...props` fuera del tag.
- `apps/web/src/app/[locale]/layout.tsx`: import de CSS relativo incorrecto.
- `apps/web/src/app/[locale]/admin/page.tsx`: import faltante `@/components/ui/select`.
- `apps/web/src/i18n/request.ts`: `next-intl` requeria retornar `locale` en `RequestConfig`.

### Tests

- `apps/web/__tests__/webhooks/dispatcher.test.ts`: faltaba `webhook_event` en SQLite in-memory y `processedAt` se guardaba como `Date.now()` en vez de `Date`.
- `apps/web/__tests__/api/webhooks-ghl.test.ts`: el test de firma valida dependia del dispatcher async/DB real.
- `apps/web/__tests__/api/snapshots.test.ts`: faltaba `snapshot_draft` en SQLite in-memory.

### Smoke

- `scripts/navigation-smoke.ts`: navegaba rutas legacy sin locale para paginas que ahora viven bajo `/{locale}`.
- `apps/web/src/proxy.ts`: RBAC de admin no normalizaba rutas localizadas como `/es/admin`.
- `apps/web/src/app/[locale]/layout.tsx`: faltaban `NextIntlClientProvider` y `NuqsAdapter`; `/es/admin` fallaba en runtime.

## Correcciones Aplicadas

- Reparados syntax/imports de build en dry-run, table, layout y select UI.
- Agregado `apps/web/src/components/ui/select.tsx` con API usada por admin.
- Reutilizado `ensureAppSchema(sqlite)` en setup de tests multi-tenant para evitar drift futuro.
- Mockeado `webhookDispatcher.ingest` y `webhookDispatcher.dispatch` en tests de ruta webhook.
- Corregido `processedAt` del dispatcher a `new Date()`.
- Actualizado `next-intl` request config para retornar `locale`.
- Montados `NextIntlClientProvider` y `NuqsAdapter` en layout localizado.
- Normalizado proxy para RBAC con prefijos `es`/`en`.
- Actualizado smoke navegable para rutas `/{locale}`.
- Reconciliados `STATE.md` y `PLAN.md`.

## Baseline Final

- [pass] `npm run typecheck`
- [pass] `npm run test --workspace=@inteligencia/core`
- [pass] `npm run test --workspace=web`
- [pass] `npm run validate:visual`
- [pass] `npm run build:web`
- [pass] `npm run test --workspace=web -- webhooks`
- [pass] `npm run test --workspace=web -- snapshots`
- [pass] `npm run smoke:navigation`

## Estado Real de Fases

- **Phase 26 Webhooks**: cerrada localmente con T-DELTA-05; tests focales, persistencia, dispatcher, retry y smoke verdes.
- **Phase 27 i18n/Dark/A11y**: parcial. i18n runtime estabilizado; faltan dark mode y a11y audit.
- **Phase 28 Analytics**: parcial. Pantalla admin compila y smoke pasa; faltan pruebas de datos, filtros y cobertura funcional.

## Backlog Delta

Ver `plans/DELTA-BACKLOG-2026-05-06.md`.

## T-DELTA-05 Cierre Webhooks E2E

- `POST /api/webhooks/ghl` mantiene firma Ed25519 sobre raw body y ahora responde `400` para JSON invalido.
- La extraccion de tenant cubre `locationId` y `location.id`; payload sin tenant sigue en `400`.
- El dispatcher quedo aislable en tests y sin registry global contaminado para casos focales.
- Handlers de `ContactCreate`, `OpportunityStatusUpdate`, `AppointmentBooked` y fallback proactive usan payloads tipados basados en `Record<string, unknown>`.
- Retry cron tipa `summary/details` y cubre auth, filtro `failed`, `attempts < 3`, limite 10 y errores por evento.
- Verificacion ejecutada: `typecheck`, core tests, web tests, visual validation, build web, webhooks focal y smoke navegable.

### Residual / Proximo

- La rebanada no ejecuto un webhook real contra HighLevel; el contrato se valida localmente con firmas Ed25519 generadas en test.
- `T-DELTA-06` se cerro despues como base i18n, dark mode y accesibilidad.

## T-DELTA-06 Cierre i18n / Dark / A11y Base

- Phase 27 quedo estabilizada en su base tecnica: provider de tema, toggle dark mode, sidebar localizado, landmark principal y dropdowns con ARIA basico.
- La auditoria focal vive en `docs/audits/AUDIT-I18N-A11Y-DELTA-2026-05-06.md`.
- Residual documentado: traduccion editorial completa y auditoria Lighthouse/axe externa.
- `T-DELTA-07` se cerro despues como base analytics/admin coverage.

## T-DELTA-07 Cierre Analytics/Admin Base

- Phase 28 quedo estabilizada en su base: `/es/admin`, `AnalyticsGrid`, `/api/admin/stats`, `/api/admin/stats/trends`, filtros, estados vacios/error y tests focales.
- La auditoria focal vive en `docs/audits/AUDIT-ANALYTICS-DELTA-2026-05-06.md`.
- Residual documentado: reporting avanzado/export y QA visual con datos reales.
- El Delta 26/27/28 queda cerrado a nivel baseline; el proximo paso es definir un nuevo backlog de robustez de producto.
