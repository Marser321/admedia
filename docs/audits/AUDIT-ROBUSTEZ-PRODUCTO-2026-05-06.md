# Audit Robustez Producto 2026-05-06

## Summary

El Delta 26/27/28 quedo cerrado con baseline verde. Esta auditoria abre la siguiente capa: robustez de producto sobre flujos core, QA visual con datos reales, traduccion editorial, logs residuales y cobertura de UI/rutas.

## Baseline

- [pass] `npm run typecheck`
- [pass] `npm run test --workspace=@inteligencia/core`
- [pass] `npm run test --workspace=web`
- [pass] `npm run validate:visual`
- [pass] `npm run build:web`
- [pass] `npm run smoke:navigation`

## Hallazgos

- T-ROB-01 cerro una pasada navegada con datos reales en `qa/PRODUCT-QA-2026-05-06.md`.
- El smoke navegable cubre status HTTP, pero no valida interacciones profundas ni estados con datos reales.
- QA visual detecto y corrigio un hydration mismatch global en `Topbar` causado por `next-themes`.
- QA visual detecto un bug menor pendiente en `/es/cases`: el `h1` queda como `Bandeja de Casos0`; se convirtio en T-ROB-07.
- T-ROB-02 cerro robustez inicial de snapshots: navegacion localizada, errores visibles y tipado de deploy/drift.
- Existen tests API fuertes para snapshots/cases/settings/admin, pero no hay QA automatizada de UI para flujos como deploy/customize/edit, cierre de caso o settings GHL.
- Phase 27 dejo residual editorial: `messages/es.json` y `messages/en.json` cubren principalmente `Analytics`; la mayoria de pantallas siguen con texto hardcodeado.
- `qa/console-logs-found.txt` contiene logs residuales historicos; muchos ya fueron resueltos, pero falta una pasada actualizada sobre rutas sensibles y hot paths.
- Reportes previos de QA mencionaban bugs de schema ya cerrados; conviene generar un reporte nuevo que refleje el estado post Delta.

## Backlog Nuevo

Ver `plans/ROBUSTEZ-BACKLOG-2026-05-06.md`.

## Prioridad Recomendada

1. `T-ROB-03`: Robustecer cases/brain learning loop.
2. `T-ROB-04`: Robustecer settings GHL.
3. `T-ROB-05`: Traduccion editorial incremental.
4. `T-ROB-06`: Re-audit logs residuales actualizados.
5. `T-ROB-07`: Pulir heading accesible de cases.
