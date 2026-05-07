# PHASE 09 — Funcionalidades Profundas y Operación Avanzada

> **Estado**: ✅ Completada · **Predecesora**: Fase 8. · **Sucesora**: Fase 10.

## Objetivo

Evolucionar la interfaz de una herramienta de "monitoreo" a una de "operación y configuración profunda". Esto incluye la inspección detallada de snapshots, la gestión real del aprendizaje (RAG), y el control granular de las acciones del agente sobre GoHighLevel.

## Roadmap de Implementación

### Bloque A: Configuración Profunda de Snapshots
#### [L3] T-9A.1: Inspector de Recursos y Modo Dual ✅
- **Archivos**: `apps/web/src/app/snapshots/[id]/page.tsx`
- Toggle JSON/Visual implementado.
- Modo Dev muestra debug info en metadata.
- Estética premium con terminal viewer para JSON crudo.

### T-9A.2.1 · [L2] Hook de validación Dry-Run para Snapshots ✅

**Contexto**: Necesitamos validar el JSON override contra el schema del snapshot sin impactar a GHL, preparando el estado para la UI del editor.

**Archivos**:
- `apps/web/src/hooks/use-snapshot-dry-run.ts` (crear)

**Dependencias**: T-9A.1

**Plantillas / referencias**:
- `apps/web/src/hooks/use-action-logs.ts` — patrón de hook para estado local/API

**Implementación**:
1. Crear el hook `useSnapshotDryRun` que tome el schema original.
2. Implementar lógica para hacer merge profundo del JSON override con el schema original.
3. Exponer el estado `isSimulating`, `diffs`, y `errors`.

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.
- [x] Hook maneja correctamente errores de sintaxis JSON y actualiza el estado `errors`.

**Out of scope**:
- No conectar con GHL real ni mutar datos remotos.

**Comando de verificación**:
```bash
npm run typecheck
```

### T-9A.2.2 · [L2] Componente UI de Override JSON ✅

**Contexto**: Interfaz para editar parámetros del snapshot usando un visor terminal premium.

**Archivos**:
- `apps/web/src/components/snapshots/json-override-editor.tsx` (crear)
- `apps/web/src/app/snapshots/[id]/page.tsx` (modificar)

**Dependencias**: T-9A.2.1

**Plantillas / referencias**:
- `apps/web/src/components/chat/chat-interface.tsx` — patrón de UI premium y glassmorphism

**Implementación**:
1. Crear el componente `JsonOverrideEditor` con un textarea que soporte syntax highlighting básico.
2. Integrar el hook `useSnapshotDryRun` para mostrar errores y diffs en tiempo real abajo del textarea.
3. Renderizar el componente dentro de la pestaña de Configuración en `apps/web/src/app/snapshots/[id]/page.tsx`.

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.
- [x] UI muestra los diffs cuando el JSON se modifica válidamente.

**Out of scope**:
- No implementar autocompletado avanzado (IntelliSense) en el textarea.

**Comando de verificación**:
```bash
npm run typecheck
```

### T-9A.2.3 · [L2] Endpoint de simulación (Dry-Run API) ✅

**Contexto**: Backend para procesar simulaciones de override si la lógica excede lo que debe hacerse en el cliente o requiere validar contra schemas en el server.

**Archivos**:
- `apps/web/src/app/api/snapshots/dry-run/route.ts` (crear)

**Dependencias**: T-9A.2.1

**Plantillas / referencias**:
- `apps/web/src/app/api/snapshots/deploy/route.ts` — patrón de endpoint y manejo de req/res

**Implementación**:
1. Crear endpoint POST que reciba `snapshotId` y `overrideJson`.
2. Validar payload con Zod.
3. Devolver los diffs calculados en un formato estándar.

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.
- [x] Endpoint retorna status 200 con la estructura de diffs válida ante un payload correcto.

**Out of scope**:
- No mutar la base de datos local ni realizar llamadas a GHL.

**Comando de verificación**:
```bash
npm run typecheck
```

### Bloque B: Gestión del Conocimiento (Cerebro V2)
#### [L2] T-9B.1: Integración Real con Drizzle ✅
- **Schema**: `lessons` table con campos ricos (title, problem, stepsApplied, tags, confidence, etc.)
- **Schema**: `actionLogs` table para el Transparency Engine.
- **API**: `/api/lessons` conectada a SQLite vía Drizzle (CRUD real).
- **API**: `/api/action-logs` con polling cada 5s en modo Dev.
- **Seed**: Script `db:seed` con 4 lecciones + 4 logs de ejemplo.

#### [L3] T-9B.2: Editor de Lecciones ✅
- Editor inline en el Kanban (editar título, problema, outcome antes de aprobar).
- Acciones de aprobar/rechazar conectadas a la DB.

### Bloque C: Control y Auditoría GHL
#### [L2] T-9C.1: Location Selector Global ✅
- Dropdown nativo con búsqueda implementado en Topbar.
- Persiste en localStorage y se propaga vía AppStateContext.

#### [L3] T-9C.2: Dashboard de Actividad ✅ (Structure)
- Admin dashboard con métricas (conversaciones, tokens, costos).
- Gráficos placeholder listos para Opus conecte con analíticas reales.

### Bloque D: Tutoría y Onboarding
#### [L2] T-9D.1: Capabilities Hub ✅
- Catálogo de skills del agente con herramientas atómicas y estados.
- Búsqueda implementada.

### Bloque E: Gestión de Casos (Nuevo)
#### [L2] T-9E.1: Bandeja de Casos ✅
- Listado con filtrado por locación, estados de lectura, tags.
- Navegación a detalle de caso individual.

#### [L2] T-9E.2: Detalle de Caso ✅
- Timeline de conversación con burbujas user/assistant.
- Tool call badges visibles en modo Dev (herramienta, duración).
- Banner de lección sugerida que conecta con el Cerebro.

---

## Verificación de Calidad

- ✅ Tipografía: Montserrat (sans) + JetBrains Mono (code)
- ✅ Aislamiento: locationId propagado vía contexto global.
- ✅ DB: Schema Drizzle evolucionado con push + seed funcionando.
- ✅ Hidratación: Sin errores de SSR/client mismatch.
- ⏳ Auth: MissingSecret esperado sin .env (no bloquea desarrollo).
