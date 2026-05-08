# Logs y TODOs Residuales - Robustez 2026-05-08

## Resumen

- `console.*` total en `apps/web/src` y `packages/core/src`: 45.
- `console.*` runtime no test/no smoke/no seed: 16.
- `TODO:` activos reales: 5.
- Severidad: no bloqueante para MVP mientras lint/build/tests pasen.

## Console runtime no test/no smoke/no seed

### UI client/admin - tarea media

Estos `console.error` viven en pantallas cliente/admin y deberian moverse gradualmente a toast visible o logger si generan ruido:

- `apps/web/src/app/[locale]/admin/bulk-deploy/page.tsx:56`
- `apps/web/src/app/[locale]/admin/health/page.tsx:87`
- `apps/web/src/app/[locale]/admin/health/page.tsx:107`
- `apps/web/src/app/[locale]/admin/learning-pipeline/page.tsx:42`
- `apps/web/src/app/[locale]/admin/security/page.tsx:40`
- `apps/web/src/app/[locale]/admin/skill-gaps/page.tsx:49`
- `apps/web/src/app/[locale]/brain/page.tsx:80`
- `apps/web/src/app/[locale]/brain/page.tsx:104`
- `apps/web/src/app/[locale]/brain/page.tsx:134`
- `apps/web/src/app/[locale]/cases/[id]/page.tsx:83`
- `apps/web/src/app/[locale]/cases/page.tsx:56`
- `apps/web/src/app/[locale]/settings/page.tsx:73`
- `apps/web/src/components/snapshots/json-override-editor.tsx:34`

Clasificacion: tarea media, no bloquear MVP.

### Parse defensivo de chat - aceptable por ahora

- `apps/web/src/components/chat/chat-interface.tsx:325`
- `apps/web/src/components/chat/chat-interface.tsx:350`
- `apps/web/src/components/chat/chat-interface.tsx:374`

Clasificacion: aceptable por ahora; son parse fallbacks de UI. Si molestan en produccion, mover a logger/debug.

### Tests, smoke y seed - fuera de deuda runtime

Los 29 restantes viven en tests, smoke de skills o seed de DB. No se limpian en esta rebanada.

## TODO activos reales

- `apps/web/src/app/api/lessons/extract/route.ts:82`: refactor a store unificado `core-bridge` cuando pgvector soporte candidates.
  - Clasificacion: tarea media/post-MVP. No bloquear si extraccion manual funciona.
- `apps/web/src/lib/skill-suggestions/scaffolder.ts:18`: TODO intencional en scaffold generado.
- `apps/web/src/lib/skill-suggestions/scaffolder.ts:40`: validar endpoint/schema contra docs oficiales GHL.
- `apps/web/src/lib/skill-suggestions/scaffolder.ts:51`: definir scopes.
- `apps/web/src/lib/skill-suggestions/scaffolder.ts:80`: agregar tests generados.
  - Clasificacion scaffolder: deuda de generador, no hot path de MVP.

## Decision T-ROB-06

T-ROB-06 queda cerrado como auditoria/clasificacion. La limpieza completa de warnings/logs pasa a deuda residual post-checkpoint.

## Verificacion usada

```powershell
Get-ChildItem -Path .\apps\web\src,.\packages\core\src -Recurse -File |
  Select-String -Pattern 'console\.log|console\.warn|console\.error'

rg "TODO:" apps/web/src packages/core/src -n
```
