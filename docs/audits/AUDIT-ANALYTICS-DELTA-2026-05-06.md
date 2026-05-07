# Audit Analytics Delta 2026-05-06

## Summary

`T-DELTA-07` cerro la cobertura base de Phase 28 analytics/admin. El dashboard `/es/admin` ahora tiene tipos internos, estados vacios/error, filtros mas seguros y tests para `/api/admin/stats/trends`.

## Hallazgos

- `AnalyticsGrid` usaba `any[]` para requests, skills y breakdown.
- `/es/admin` usaba `any` en conversaciones recientes y no tenia estado de error para stats generales.
- `messages/*.json` no tenia `Analytics.successVsErrorsBySkill`, clave usada por el dashboard.
- `/api/admin/stats/trends` agrupaba timestamps en milisegundos como si fueran segundos.
- El schema in-memory de tests no creaba `skill_usage_metric`, lo que podia ocultar drift.

## Correcciones Aplicadas

- Tipos explicitos para trend data, skill breakdown y conversaciones recientes.
- Estados de error y empty state para charts, stats generales y conversaciones recientes.
- `days` queda acotado entre 1 y 90 en la API trends.
- Agrupacion de request metrics corregida con `created_at / 1000`.
- Tests nuevos cubren payload vacio, filtro `locationId`, metricas de skills, impacto y rechazo a client users.

## Verification

- [pass] `npm run test --workspace=web -- admin-stats`
- [pass] `npm run typecheck`
- [pass] `npm run test --workspace=web`
- [pass] `npm run validate:visual`
- [pass] `npm run test --workspace=@inteligencia/core`
- [pass] `npm run build:web`
- [pass] `npm run smoke:navigation`

## Residual

- No se hizo QA visual pixel-level de charts con datos reales.
- No se agrego exportacion/reporting avanzado; queda fuera de esta rebanada.
