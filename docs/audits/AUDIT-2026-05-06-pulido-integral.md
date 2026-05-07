# Auditoria Integral y Backlog de Pulido - 2026-05-06

## Resumen Ejecutivo

Estado de base verificado:

- `npm run typecheck` pasa.
- `npm run test --workspace=@inteligencia/core` pasa: 20 archivos, 103 tests.
- `npm run test --workspace=web` pasa: 13 archivos, 39 tests.
- `npm run validate:visual` pasa: 5 paths del manifest existen.

Bloqueo principal:

- `npm run build:web` falla en `apps/web/src/app/snapshots/[id]/page.tsx:45` porque `searchParams` no esta definido. El bundle compila, pero el typecheck de Next bloquea el build de produccion.

Riesgo operativo principal:

- CI no ejecuta `npm run build:web` y ademas llama `npm run typecheck --workspace=web`, pero `apps/web/package.json` no define script `typecheck`. La validacion automatica no replica el cierre real de produccion.

Backlog ejecutable:

- Las microtareas derivadas de esta auditoria viven en `plans/PULIDO-BACKLOG-2026-05-06.md`.

## P0 - Produccion y Build

### AUD-P0-01 - Build web roto por `searchParams` no definido

**Archivo**: `apps/web/src/app/snapshots/[id]/page.tsx:45`

**Evidencia**: `npm run build:web` falla con:

```text
Type error: Cannot find name 'searchParams'. Did you mean 'useSearchParams'?
```

**Impacto**: bloquea deploy de Next. `tsc -b` no captura este error, por lo que el proyecto puede parecer verde localmente aunque no sea deployable.

**Criterio de aceptacion**:

- `npm run build:web` termina en verde.
- La pagina `/snapshots/[id]?action=diff` conserva el comportamiento esperado.

**Verificacion**:

```bash
npm run build:web
```

### AUD-P0-02 - CI no ejecuta build de produccion y llama un script inexistente

**Archivos**:

- `.github/workflows/ci.yml`
- `apps/web/package.json`

**Evidencia**:

- `.github/workflows/ci.yml` ejecuta `npm run typecheck --workspace=web`.
- `apps/web/package.json` no tiene script `typecheck`.
- CI no ejecuta `npm run build:web`.

**Impacto**: PRs o pushes pueden fallar por script inexistente o, si se corrige parcialmente, seguir sin detectar errores que solo aparecen en `next build`.

**Criterio de aceptacion**:

- CI corre el mismo set minimo de cierre: root typecheck, core tests, web tests, visual validation y build web.
- El workspace web expone un script `typecheck` si CI lo necesita.

**Verificacion**:

```bash
npm run typecheck
npm run test --workspace=@inteligencia/core
npm run test --workspace=web
npm run validate:visual
npm run build:web
```

### AUD-P0-03 - Warning Next 16: `middleware` deprecated

**Archivo probable**: `apps/web/src/middleware.ts`

**Evidencia**: `next build` muestra:

```text
The "middleware" file convention is deprecated. Please use "proxy" instead.
```

**Impacto**: no bloquea hoy, pero deja deuda de compatibilidad con Next 16+.

**Criterio de aceptacion**:

- Migrar el middleware/proxy siguiendo la convencion vigente de Next.
- Build sin warning de `middleware`.

**Verificacion**:

```bash
npm run build:web
```

## P1 - Seguridad, Auth y Multi-Tenant

### AUD-P1-01 - Webhook GHL sin verificacion de firma o secreto

**Archivo**: `apps/web/src/app/api/webhooks/ghl/route.ts`

**Evidencia**: `POST /api/webhooks/ghl` acepta JSON con `locationId` y dispara procesamiento en background sin validar HMAC, secret compartido, allowlist o firma de GHL.

**Impacto**: cualquier cliente externo que conozca la URL podria insertar alertas o generar trabajo del agente si provee un `locationId` valido.

**Criterio de aceptacion**:

- Rechazar requests sin firma/secreto valido.
- Mantener ACK rapido para GHL.
- Agregar tests para firma valida, firma ausente y firma invalida.

**Verificacion**:

```bash
npm run test --workspace=web -- webhooks
```

### AUD-P1-02 - Crons quedan abiertos si falta `CRON_SECRET`

**Archivos**:

- `apps/web/src/app/api/cron/auto-lesson/route.ts`
- `apps/web/src/app/api/cron/daily-briefing/route.ts`
- `apps/web/src/app/api/cron/skill-gap-detection/route.ts`

**Evidencia**: los handlers solo rechazan si `process.env.CRON_SECRET` existe y el bearer no coincide. Si la variable falta, el endpoint queda invocable sin auth.

**Impacto**: en entornos mal configurados, cualquier visitante puede disparar jobs con uso de DB/Gemini y cambios de estado.

**Criterio de aceptacion**:

- En produccion, ausencia de `CRON_SECRET` debe devolver 503/500 configuracion invalida, no permitir ejecucion.
- Tests cubren secret correcto, secret incorrecto y secret ausente.

**Verificacion**:

```bash
npm run test --workspace=web -- cron
```

### AUD-P1-03 - `settings/ghl` guarda API key sin cifrado y permite cambiar `locationId`

**Archivo**: `apps/web/src/app/api/settings/ghl/route.ts`

**Evidencia**:

- Guarda `ghlAccessToken: ghlApiKey` directamente.
- Actualiza `locationId` desde el body del cliente.
- Loguea que guarda llaves GHL para el usuario.

**Impacto**: riesgo de secreto en claro y riesgo multi-tenant si un cliente fuerza otro `locationId`.

**Criterio de aceptacion**:

- Cifrar el secreto con `encryptSecret`.
- Validar ownership del `locationId` o restringir cambios a rol interno.
- No loguear operaciones de secretos con identificadores innecesarios.

**Verificacion**:

```bash
npm run test --workspace=web -- settings
```

### AUD-P1-04 - Rutas con escritura no declaran confirmacion/doble confirmacion

**Archivos destacados**:

- `apps/web/src/app/api/snapshots/deploy/route.ts`
- `apps/web/src/app/api/snapshots/[id]/route.ts`
- `apps/web/src/app/api/snapshots/[id]/customize/route.ts`
- `apps/web/src/app/api/lessons/[id]/approve/route.ts`
- `apps/web/src/app/api/admin/skill-gaps/[id]/route.ts`
- `apps/web/src/app/api/admin/learning-proposals/[id]/route.ts`

**Evidencia**: la pasada estatica detecto metodos `POST/PATCH/DELETE` sin patrones `confirm`, `confirmed`, `pendingConfirmation` o `preview` en multiples handlers.

**Impacto**: riesgo de acciones destructivas o externas sin preview/confirmacion consistente con D-03.

**Criterio de aceptacion**:

- Clasificar cada ruta de escritura como interna, externa, destructiva o no destructiva.
- Agregar confirmacion donde aplique.
- Documentar excepciones justificadas.

**Verificacion**:

```bash
npm run test --workspace=web
```

### AUD-P1-05 - `web-builder/chat` no usa auth guard

**Archivo**: `apps/web/src/app/api/web-builder/chat/route.ts`

**Evidencia**: la matriz de rutas no detecto `getAuthedSession`, `auth()`, `AuthError` ni `handleAuthError`.

**Impacto**: posible uso no autenticado de generacion IA o tooling del web builder.

**Criterio de aceptacion**:

- Requerir sesion.
- Aplicar rol o rate limit segun el caso.
- Test de 401 sin sesion.

**Verificacion**:

```bash
npm run test --workspace=web -- web-builder
```

## P2 - Funciones Incompletas y Drift Documental

### AUD-P2-01 - Documentacion de fases desincronizada

**Archivos**:

- `AGENTS.md` raiz
- `app_inteligencia/AGENTS.md`
- `app_inteligencia/PLAN.md`
- `app_inteligencia/plans/README.md`
- `app_inteligencia/plans/BACKLOG.md`

**Evidencia**:

- `app_inteligencia/AGENTS.md` declara Fase 11 activa.
- `PLAN.md` contiene fases 16-24 marcadas cerradas y luego vuelve a abrir Fase 16 como activa.
- `plans/README.md` marca Fase 16 activa.
- `plans/BACKLOG.md` marca algunas tareas como pendientes aunque existen tests/rutas correspondientes.

**Impacto**: agentes nuevos pueden tomar tareas incorrectas o reimplementar trabajo ya existente.

**Criterio de aceptacion**:

- Definir una unica fuente de verdad de fase activa.
- Actualizar documentos para reflejar estado real.
- Mover tareas ya completadas fuera de pendientes o marcarlas con evidencia.

**Verificacion**:

```bash
Get-Content app_inteligencia/PLAN.md
Get-Content app_inteligencia/plans/BACKLOG.md
```

### AUD-P2-02 - Falta `STATE.md` operativo en `app_inteligencia`

**Archivo esperado**: `app_inteligencia/STATE.md`

**Evidencia**: no existe `STATE.md` dentro de `app_inteligencia`, aunque `context-hygiene` exige leerlo/escribirlo al inicio y cierre de sesion.

**Impacto**: se pierde memoria operativa entre sesiones y aumenta el riesgo de drift.

**Criterio de aceptacion**:

- Crear `app_inteligencia/STATE.md` con estado actual, ultimo baseline y proximo paso.
- Referenciarlo desde `app_inteligencia/AGENTS.md` si corresponde.

**Verificacion**:

```bash
Test-Path app_inteligencia/STATE.md
```

### AUD-P2-03 - Backlog contiene tareas ya implementadas o parcialmente implementadas

**Archivos**:

- `plans/BACKLOG.md`
- `packages/core/src/agent/__tests__/runtime.e2e.test.ts`
- `packages/core/src/skills/ghl/__tests__/*.test.ts`
- `apps/web/__tests__/api/*.test.ts`
- `apps/web/__tests__/multi-tenant/*.test.ts`

**Evidencia**: Fase 16 figura como activa, pero existen suites para runtime, skills nuevas, API smoke y multi-tenant; los tests actuales pasan.

**Impacto**: el backlog pierde poder operativo.

**Criterio de aceptacion**:

- Auditar cada tarea `todo` contra archivos existentes.
- Marcar como `done`, `partial` o `still todo` con evidencia.

**Verificacion**:

```bash
npm run test --workspace=@inteligencia/core
npm run test --workspace=web
```

## P3 - Calidad TS y Mantenimiento

### AUD-P3-01 - 238 ocurrencias de `any` en codigo fuente fuera de tests/smoke

**Archivos destacados**:

- `apps/web/src/auth.ts`
- `apps/web/src/app/api/chat/route.ts`
- `apps/web/src/app/api/snapshots/dry-run/route.ts`
- `apps/web/src/app/api/snapshots/drift/route.ts`
- `apps/web/src/app/admin/health/page.tsx`
- `apps/web/src/app/brain/page.tsx`
- `apps/web/src/lib/learning-pipeline/*.ts`

**Evidencia**: conteo estatico sobre `apps/web/src` y `packages/core/src`, excluyendo `__tests__` y `__smoke__`.

**Impacto**: contradice la regla dura del repo y deja huecos de tipo en auth, tokens, snapshots y UI admin.

**Criterio de aceptacion**:

- Reducir primero hot paths P1/P0.
- Permitir excepciones solo si estan documentadas y localizadas.
- Mantener `npm run typecheck` y `npm run build:web` verdes.

**Verificacion**:

```powershell
Get-ChildItem -Path '.\apps\web\src','.\packages\core\src' -Recurse -Include *.ts,*.tsx -File |
  Where-Object { $_.FullName -notmatch '\\__tests__\\|\\__smoke__\\' } |
  Select-String -Pattern '(?<![A-Za-z0-9_])any(?![A-Za-z0-9_])'
```

### AUD-P3-02 - Logs directos en hot paths y rutas sensibles

**Archivos destacados**:

- `apps/web/src/app/api/settings/ghl/route.ts`
- `apps/web/src/app/api/webhooks/ghl/route.ts`
- `apps/web/src/lib/core-bridge.ts`
- `apps/web/src/lib/ghl-token-manager.ts`
- `apps/web/src/lib/learning-pipeline/collector.ts`

**Evidencia**: 18 ocurrencias de `console.log` en codigo fuente fuera de tests/smoke.

**Impacto**: ruido operativo y posible exposicion indirecta de datos sensibles o IDs.

**Criterio de aceptacion**:

- Usar logger estructurado existente con redaction.
- Eliminar logs de secretos/token flows.
- Mantener scripts de seed fuera del alcance o documentarlos como excepcion.

**Verificacion**:

```powershell
Get-ChildItem -Path '.\apps\web\src','.\packages\core\src' -Recurse -Include *.ts,*.tsx -File |
  Where-Object { $_.FullName -notmatch '\\__tests__\\|\\__smoke__\\' } |
  Select-String -Pattern 'console\.log'
```

### AUD-P3-03 - TODO/FIXME activos en codigo fuente

**Evidencia**: 55 ocurrencias `TODO|FIXME` en `apps/web/src` y `packages/core/src`, excluyendo tests/smoke.

**Impacto**: mezcla scaffolding intencional con deuda real; conviene clasificar para que no se vuelva ruido permanente.

**Criterio de aceptacion**:

- Clasificar TODOs como `intentional scaffold`, `needs task` o `remove`.
- Convertir TODOs productivos en microtareas.

**Verificacion**:

```powershell
Get-ChildItem -Path '.\apps\web\src','.\packages\core\src' -Recurse -Include *.ts,*.tsx -File |
  Where-Object { $_.FullName -notmatch '\\__tests__\\|\\__smoke__\\' } |
  Select-String -Pattern 'TODO|FIXME'
```

## P4 - UX Funcional

### AUD-P4-01 - Paginas con fetch pero sin tipos completos

**Archivos destacados**:

- `apps/web/src/app/admin/page.tsx`
- `apps/web/src/app/admin/bulk-deploy/page.tsx`
- `apps/web/src/app/admin/health/page.tsx`
- `apps/web/src/app/brain/page.tsx`
- `apps/web/src/app/cases/[id]/page.tsx`
- `apps/web/src/app/settings/page.tsx`
- `apps/web/src/app/snapshots/audit/page.tsx`
- `apps/web/src/app/snapshots/[id]/page.tsx`

**Evidencia**: paginas con `fetch` y `any` en estado o parseo.

**Impacto**: errores de shape de API llegan a runtime y degradan la UX con estados inconsistentes.

**Criterio de aceptacion**:

- Tipar respuestas API consumidas por UI.
- Asegurar loading/error/empty states en cada pantalla.

**Verificacion**:

```bash
npm run build:web
```

### AUD-P4-02 - Validacion visual/navegacion pendiente

**Pantallas objetivo**:

- `/`
- `/snapshots`
- `/snapshots/[id]`
- `/cases`
- `/brain`
- `/settings`
- `/admin`
- `/admin/health`
- `/admin/tutorials`
- `/admin/skill-gaps`
- `/admin/security`
- `/tools/web-builder`

**Impacto**: tests unitarios pasan, pero todavia falta QA de flujos visibles: botones, estados vacios, errores de fetch, permisos por rol y responsive.

**Criterio de aceptacion**:

- Checklist manual por pantalla.
- Screenshot solo cuando haya defecto visual o flujo dudoso.
- Reporte de navegacion con rutas 200/401/403 esperadas.

**Verificacion**:

```bash
npm run dev:web
```

## P5 - Operacion y Deploy

### AUD-P5-01 - Health endpoint mezcla liveness con readiness

**Archivo**: `apps/web/src/app/api/health/route.ts`

**Evidencia**: devuelve 503 si no hay Gemini/GHL env vars, aunque la app puede estar viva para rutas basicas.

**Impacto**: monitores de uptime podrian marcar caida total por configuracion parcial de integraciones.

**Criterio de aceptacion**:

- Separar `/api/health` liveness y `/api/ready` readiness, o documentar semantica actual.

**Verificacion**:

```bash
curl http://localhost:3000/api/health
```

### AUD-P5-02 - Smoke diario depende de secretos y Slack, pero no hay plan de fallback visible

**Archivo**: `.github/workflows/smoke.yml`

**Evidencia**: workflow ejecuta smoke GHL con secrets y notifica por Slack si falla.

**Impacto**: si falta `SLACK_WEBHOOK` o secrets de GHL, la alerta puede fallar o el smoke no diferenciar configuracion ausente de API rota.

**Criterio de aceptacion**:

- Documentar secrets requeridos.
- Hacer que el workflow reporte configuracion ausente como fallo claro.

**Verificacion**:

```bash
npm run smoke --workspace=@inteligencia/core
```

## Baseline de Cierre Recomendado

Para considerar cerrado el primer sprint de pulido:

```bash
npm run typecheck
npm run test --workspace=@inteligencia/core
npm run test --workspace=web
npm run validate:visual
npm run build:web
```

## Notas de Auditoria

- No se tocaron archivos de `OPENGRAVITY/`.
- No se instalaron dependencias.
- Esta auditoria no implementa fixes funcionales; deja el inventario ejecutable para rebanadas posteriores.
