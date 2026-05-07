# TODO Classification - 2026-05-06

## Scope

Busqueda en `apps/web/src` y `packages/core/src`, excluyendo `__tests__` y `__smoke__`.

Comando:

```powershell
Get-ChildItem -Path '.\apps\web\src','.\packages\core\src' -Recurse -Include *.ts,*.tsx -File |
  Where-Object { $_.FullName -notmatch '\\__tests__\\|\\__smoke__\\' } |
  Select-String -CaseSensitive -Pattern 'TODO|FIXME'
```

## Convert To Task

### T-PUL-17 - [L2] Persistir overrides del snapshot dry-run/diff

**Origen**: `apps/web/src/app/snapshots/[id]/page.tsx:495`

**TODO**: implementar persistencia de overrides o navegacion a `/diff` con state.

**Impacto**: el usuario puede simular cambios, pero el flujo no deja una continuidad clara hacia diff/deploy con los overrides aplicados.

**Implementacion esperada**:
- Definir si los overrides viven en URL/state temporal o en DB como draft.
- Mantener aislamiento por `locationId`.
- Agregar feedback visible cuando se guardan/aplican.

**Verificacion**:

```bash
npm run test --workspace=web -- snapshots
npm run build:web
```

### T-PUL-18 - [L2] Enriquecer close-detector con metadatos de tool calls

**Origen**: `apps/web/src/lib/auto-lesson/close-detector.ts:82`

**TODO**: mejorar cuando existan metadatos de tools en el input.

**Impacto**: el auto-lesson puede cerrar conversaciones con menos precision porque solo mira texto/tiempo, no si hubo ejecucion real de herramientas.

**Implementacion esperada**:
- Extender `CloseDetectorInput` con metadatos opcionales de tool calls.
- Ajustar heuristica sin romper compatibilidad actual.
- Cubrir con tests de precision.

**Verificacion**:

```bash
npm run test --workspace=web -- auto-lesson
```

### T-PUL-19 - [L2] Definir politica de metricas historicas de performance

**Origen**: `apps/web/src/lib/metrics.ts:21`

**TODO**: persistir metricas en DB si se requiere historico de performance por usuario.

**Impacto**: hoy el monitoreo operacional puede quedarse sin historia consultable por usuario/location para investigar regresiones.

**Implementacion esperada**:
- Decidir si la fuente de verdad sera DB, proveedor externo o logs estructurados.
- Si se persiste en DB, disenar tabla y retencion antes de implementar.
- No guardar prompts ni datos sensibles en metricas.

**Verificacion**:

```bash
npm run typecheck
npm run test --workspace=web -- metrics
```

## Scaffold Intentional

Estos TODOs viven dentro del generador de stubs de skills. No son deuda ejecutable del runtime actual; son marcadores que deben aparecer en el codigo generado para que un humano complete scopes, schemas y endpoints antes de activar una skill nueva.

- `apps/web/src/lib/skill-suggestions/scaffolder.ts:18` - schema zod placeholder.
- `apps/web/src/lib/skill-suggestions/scaffolder.ts:40` - validacion contra documentacion oficial GHL.
- `apps/web/src/lib/skill-suggestions/scaffolder.ts:51` - scopes necesarios.
- `apps/web/src/lib/skill-suggestions/scaffolder.ts:58` - endpoint placeholder.
- `apps/web/src/lib/skill-suggestions/scaffolder.ts:80` - tests unitarios sugeridos para el stub.

## False Positives

No son TODO/FIXME activos:

- `apps/web/src/app/api/snapshots/list/route.ts:2` - palabra `TODOS` en documentacion castellana.
- `packages/core/src/skills/ghl/_template.ts:8` - palabra `TODOS` en documentacion castellana.

