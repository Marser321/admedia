# STATE

## Foco Actual

- **Fase activa**: Robustez de Producto 2026-05-06.
- **Objetivo**: convertir baseline verde en flujos core robustos con QA visual, estados reales, cobertura UI y deuda residual controlada.
- **Micro-tarea actual**: T-ROB-03, robustecer cases/brain learning loop.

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
- QA producto: `qa/PRODUCT-QA-2026-05-06.md`
- Backlog delta: `plans/DELTA-BACKLOG-2026-05-06.md`
- Backlog robustez: `plans/ROBUSTEZ-BACKLOG-2026-05-06.md`
- Backlog pulido previo: `plans/PULIDO-BACKLOG-2026-05-06.md`

## Next

- Ejecutar T-ROB-03: robustecer cases/brain learning loop.
