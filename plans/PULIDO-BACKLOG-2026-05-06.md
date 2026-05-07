# PULIDO BACKLOG - Auditoria Integral 2026-05-06

> Origen: `docs/audits/AUDIT-2026-05-06-pulido-integral.md`.
> Estado actual: Sprint 1 y Sprint 2 cerrados; backlog sigue como fuente operativa para las proximas rebanadas.

## Prioridad P0 - Bloquean Produccion

### T-PUL-01 - [L1] Corregir `searchParams` en detalle de snapshot

**Status**: done (2026-05-06)

**Contexto**: `npm run build:web` falla porque `searchParams` se usa sin declarar en la pagina de detalle de snapshot.

**Archivos**:
- `apps/web/src/app/snapshots/[id]/page.tsx` (modificar)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- `apps/web/src/app/snapshots/[id]/page.tsx` - ya importa `useSearchParams`.

**Implementacion**:
1. Declarar `const searchParams = useSearchParams();` dentro del componente antes de usar `searchParams.get("action")`.
2. Mantener el flujo `action === "diff"` sin cambios funcionales.

**Criterio de aceptacion**:
- [x] `npm run build:web` pasa.
- [x] `/snapshots/[id]?action=diff` sigue disparando compare.

**Out of scope**:
- No refactorizar la pagina completa.
- No tocar APIs de snapshots.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run build:web
```

### T-PUL-02 - [L2] Alinear CI con el cierre real de produccion

**Status**: done (2026-05-06)

**Contexto**: CI llama un script inexistente del workspace web y no ejecuta `build:web`, dejando pasar fallos de Next build.

**Archivos**:
- `.github/workflows/ci.yml` (modificar)
- `apps/web/package.json` (modificar)

**Dependencias**: T-PUL-01.

**Plantillas / referencias**:
- `package.json` raiz - scripts de cierre existentes.
- `.github/workflows/ci.yml` - flujo actual.

**Implementacion**:
1. Agregar script `typecheck` en `apps/web/package.json` o reemplazar el paso de CI por `npm run typecheck` raiz.
2. Agregar paso CI para `npm run test --workspace=@inteligencia/core`.
3. Agregar paso CI para `npm run build:web`.
4. Mantener `npm run validate:visual`.

**Criterio de aceptacion**:
- [x] El workflow usa comandos existentes.
- [x] El workflow cubre typecheck, tests core, tests web, visual y build web.

**Out of scope**:
- No cambiar secrets ni deploy.
- No instalar acciones nuevas.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run typecheck && npm run test --workspace=@inteligencia/core && npm run test --workspace=web && npm run validate:visual && npm run build:web
```

### T-PUL-03 - [L2] Migrar `middleware` a convencion `proxy` de Next 16

**Status**: done (2026-05-06)

**Contexto**: `next build` advierte que la convencion `middleware` esta deprecada.

**Archivos**:
- `apps/web/src/middleware.ts` (modificar o mover)
- `apps/web/src/proxy.ts` (crear si aplica)

**Dependencias**: T-PUL-01.

**Plantillas / referencias**:
- Documentacion local de Next instalada en `node_modules/next/dist/docs/` si existe.
- Warning emitido por `next build`.

**Implementacion**:
1. Revisar el middleware actual y su matcher.
2. Migrar a la convencion `proxy` compatible con Next 16.
3. Mantener protecciones de rutas y comportamiento de auth.

**Criterio de aceptacion**:
- [x] `npm run build:web` pasa sin warning de middleware deprecated.
- [x] Rutas protegidas siguen redirigiendo/negando acceso igual que antes.

**Out of scope**:
- No redisenar auth.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run build:web
```

## Prioridad P1 - Seguridad y Multi-Tenant

### T-PUL-04 - [L3] Proteger webhook GHL con firma o secreto compartido

**Status**: done (2026-05-06)

**Contexto**: `POST /api/webhooks/ghl` acepta payloads externos sin verificar origen.

**Archivos**:
- `apps/web/src/app/api/webhooks/ghl/route.ts` (modificar)
- `apps/web/__tests__/api/webhooks-ghl.test.ts` (crear)
- `.env.example` (modificar si existe en `app_inteligencia`)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- `apps/web/src/app/api/cron/auto-lesson/route.ts` - patron simple Bearer.
- Documentacion oficial de webhook signing de GHL si se decide HMAC.

**Implementacion**:
1. Definir mecanismo: HMAC oficial de GHL si esta disponible; si no, Bearer/shared secret `GHL_WEBHOOK_SECRET`.
2. Rechazar requests sin credencial valida antes de parsear/procesar.
3. Mantener respuesta rapida cuando la validacion es correcta.
4. Agregar tests de credencial valida, ausente e invalida.

**Criterio de aceptacion**:
- [x] Requests sin secreto/firma devuelven 401.
- [x] Requests validos devuelven 200 rapido.
- [x] Tests cubren 3 escenarios.

**Out of scope**:
- No cambiar la logica de `ProactiveAgent`.
- No tocar schemas DB.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run test --workspace=web -- webhooks
```

### T-PUL-05 - [L2] Hacer fail-closed los cron endpoints sin `CRON_SECRET`

**Status**: done (2026-05-06)

**Contexto**: si `CRON_SECRET` no existe, los crons quedan abiertos.

**Archivos**:
- `apps/web/src/app/api/cron/auto-lesson/route.ts` (modificar)
- `apps/web/src/app/api/cron/daily-briefing/route.ts` (modificar)
- `apps/web/src/app/api/cron/skill-gap-detection/route.ts` (modificar)
- `apps/web/__tests__/api/cron-auth.test.ts` (crear o extender tests existentes)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- Patron de auth cron existente en los tres handlers.

**Implementacion**:
1. Extraer helper local o compartido para validar cron auth.
2. Si `CRON_SECRET` falta, devolver error de configuracion y no ejecutar.
3. Si bearer no coincide, devolver 401.
4. Cubrir los tres endpoints con tests.

**Criterio de aceptacion**:
- [x] Sin `CRON_SECRET`, no hay ejecucion.
- [x] Con secret incorrecto, 401.
- [x] Con secret correcto, ejecuta.

**Out of scope**:
- No agregar scheduler nuevo.
- No cambiar frecuencia de cron.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run test --workspace=web -- cron
```

### T-PUL-06 - [L3] Cifrar y validar settings GHL por usuario/location

**Status**: done (2026-05-06)

**Contexto**: `settings/ghl` guarda API key en claro y permite setear `locationId` desde body.

**Archivos**:
- `apps/web/src/app/api/settings/ghl/route.ts` (modificar)
- `apps/web/src/app/api/settings/ghl/current/route.ts` (revisar)
- `apps/web/__tests__/api/settings-ghl.test.ts` (crear)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- `apps/web/src/lib/crypto.ts` - `encryptSecret` / `decryptSecret`.
- `apps/web/src/lib/auth-guard.ts` - ownership helpers.

**Implementacion**:
1. Cifrar `ghlApiKey` antes de persistir.
2. Validar que clientes no puedan asignarse un `locationId` ajeno.
3. Definir si internos pueden cambiar `locationId` y bajo que input.
4. Eliminar logs de guardado de llaves.
5. Agregar tests de secreto cifrado, cliente own location y cliente cross-tenant rechazado.

**Criterio de aceptacion**:
- [x] El token persistido no coincide con el input plano.
- [x] Cliente no puede setear location ajena.
- [x] Interno conserva flujo permitido definido.

**Out of scope**:
- No implementar OAuth GHL completo.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run test --workspace=web -- settings
```

### T-PUL-07 - [L2] Clasificar rutas de escritura y aplicar confirmacion donde corresponda

**Status**: done (2026-05-06)

**Contexto**: multiples handlers `POST/PATCH/DELETE` no declaran confirmacion o preview.

**Archivos**:
- `apps/web/src/app/api/snapshots/deploy/route.ts` (revisar/modificar)
- `apps/web/src/app/api/snapshots/[id]/route.ts` (revisar/modificar)
- `apps/web/src/app/api/lessons/[id]/approve/route.ts` (revisar/modificar)
- `apps/web/src/app/api/admin/skill-gaps/[id]/route.ts` (revisar/modificar)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- D-03 en `CONTEXT.md`.
- Skills con `confirmBeforeWrite: true` en `packages/core/src/skills`.

**Implementacion**:
1. Inventariar rutas de escritura como destructiva, externa, interna reversible o interna no destructiva.
2. Exigir `confirmed: true` o preview previo donde aplique.
3. Documentar excepciones en comentarios breves o informe.
4. Agregar/ajustar tests.

**Criterio de aceptacion**:
- [x] Deploy/delete externos o destructivos no ejecutan sin confirmacion.
- [x] Tests cubren rechazo sin confirmacion.

**Out of scope**:
- No redisenar UI completa.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run test --workspace=web
```

### T-PUL-08 - [L2] Agregar auth/rate-limit a web-builder chat

**Status**: done (2026-05-06)

**Contexto**: `apps/web/src/app/api/web-builder/chat/route.ts` no usa auth guard detectado.

**Archivos**:
- `apps/web/src/app/api/web-builder/chat/route.ts` (modificar)
- `apps/web/__tests__/api/web-builder-chat.test.ts` (crear)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- `apps/web/src/app/api/chat/route.ts` - patron auth de chat general.

**Implementacion**:
1. Requerir sesion autenticada.
2. Definir roles permitidos segun producto actual.
3. Agregar rate limit simple si llama IA.
4. Test 401 sin sesion y 200 con sesion valida.

**Criterio de aceptacion**:
- [x] Sin sesion devuelve 401.
- [x] Con sesion valida conserva funcionalidad.

**Out of scope**:
- No cambiar prompts del web builder.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run test --workspace=web -- web-builder
```

## Prioridad P2 - Documentacion y Estado

### T-PUL-09 - [L2] Sincronizar fuentes de verdad de fases y backlog

**Status**: done (2026-05-06)

**Contexto**: `AGENTS.md`, `PLAN.md`, `plans/README.md` y `plans/BACKLOG.md` se contradicen.

**Archivos**:
- `AGENTS.md` raiz (modificar si aplica)
- `app_inteligencia/AGENTS.md` (modificar)
- `app_inteligencia/PLAN.md` (modificar)
- `app_inteligencia/plans/README.md` (modificar)
- `app_inteligencia/plans/BACKLOG.md` (modificar)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- `plans/CONVENTIONS.md` - reglas de estado.
- Resultados verdes de tests actuales.

**Implementacion**:
1. Elegir `PLAN.md` o `plans/README.md` como fuente primaria.
2. Marcar fases reales activas/cerradas con evidencia.
3. Reconciliar tareas de Fase 16 ya cubiertas por tests.
4. Agregar referencia a este backlog de pulido.

**Criterio de aceptacion**:
- [x] No hay dos fases activas contradictorias.
- [x] Fase activa visible coincide en documentos principales.
- [x] Tareas ya hechas no figuran como `todo`.

**Out of scope**:
- No cambiar decisiones D-NN.

**Comando de verificacion**:

```bash
cd app_inteligencia && Select-String -Path .\PLAN.md,.\plans\README.md,.\AGENTS.md -Pattern 'active|activa|Fase'
```

### T-PUL-10 - [L1] Crear `STATE.md` operativo del monorepo

**Status**: done (2026-05-06)

**Contexto**: `context-hygiene` exige `STATE.md`, pero no existe en `app_inteligencia`.

**Archivos**:
- `app_inteligencia/STATE.md` (crear)
- `app_inteligencia/AGENTS.md` (modificar si se referencia)

**Dependencias**: T-PUL-09 recomendado.

**Plantillas / referencias**:
- `templates/gsd/STATE.md`.
- `docs/audits/AUDIT-2026-05-06-pulido-integral.md`.

**Implementacion**:
1. Crear estado actual con foco "Pulido integral".
2. Registrar baseline verde y build roto.
3. Definir `Next` con T-PUL-01.

**Criterio de aceptacion**:
- [x] `app_inteligencia/STATE.md` existe.
- [x] Incluye current focus, last session y next.

**Out of scope**:
- No borrar historial existente en otros `state.md`.

**Comando de verificacion**:

```bash
cd app_inteligencia && Test-Path .\STATE.md
```

## Prioridad P3 - TypeScript, Logs y Mantenimiento

### T-PUL-11 - [L2] Reducir `any` en hot paths P0/P1

**Status**: done (2026-05-06)

**Contexto**: hay 238 ocurrencias de `any` fuera de tests/smoke; algunas estan en auth, chat, settings, snapshots y crons.

**Archivos**:
- `apps/web/src/auth.ts` (modificar)
- `apps/web/src/app/api/chat/route.ts` (modificar)
- `apps/web/src/app/api/snapshots/dry-run/route.ts` (modificar)
- `apps/web/src/app/api/cron/auto-lesson/route.ts` (modificar)

**Dependencias**: T-PUL-01, T-PUL-05 recomendado.

**Plantillas / referencias**:
- Tipos de `next-auth`.
- Schemas existentes de DB y snapshot.

**Implementacion**:
1. Tipar callbacks OAuth/session/eventos sin `any` donde sea directo.
2. Reemplazar `as any` en crons por union type compatible con schema.
3. Tipar estructuras de diff/dry-run.
4. Mantener cambios por slice de menos de 200 lineas.

**Criterio de aceptacion**:
- [x] Baja el conteo de `any` en hot paths seleccionados.
- [x] `npm run typecheck` y `npm run build:web` pasan.

**Out of scope**:
- No perseguir los 238 usos en una sola tarea.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run typecheck && npm run build:web
```

### T-PUL-12 - [L1] Reemplazar logs directos en rutas sensibles

**Status**: done (2026-05-06)

**Contexto**: hay logs directos en settings GHL, webhooks, core bridge y token manager.

**Archivos**:
- `apps/web/src/app/api/settings/ghl/route.ts` (modificar)
- `apps/web/src/app/api/webhooks/ghl/route.ts` (modificar)
- `apps/web/src/lib/ghl-token-manager.ts` (modificar)
- `apps/web/src/lib/core-bridge.ts` (modificar)

**Dependencias**: T-PUL-06 recomendado.

**Plantillas / referencias**:
- Logger Pino existente si ya esta integrado.
- `apps/web/src/lib/security-audit.ts` para eventos de seguridad.

**Implementacion**:
1. Eliminar logs de secretos o tokens.
2. Reemplazar logs operativos por logger estructurado con redaction.
3. Mantener logs de scripts seed fuera de esta tarea.

**Criterio de aceptacion**:
- [x] No quedan `console.log` en los archivos objetivo.
- [x] No se imprime token, API key ni secreto.

**Out of scope**:
- No limpiar todos los logs del repo.

**Comando de verificacion**:

```powershell
cd app_inteligencia
Select-String -Path .\apps\web\src\app\api\settings\ghl\route.ts,.\apps\web\src\app\api\webhooks\ghl\route.ts,.\apps\web\src\lib\ghl-token-manager.ts,.\apps\web\src\lib\core-bridge.ts -Pattern 'console\.log'
```

### T-PUL-13 - [L1] Clasificar TODO/FIXME activos

**Status**: done (2026-05-06)

**Contexto**: hay 55 TODO/FIXME fuera de tests/smoke.

**Archivos**:
- `docs/audits/TODO-CLASSIFICATION-2026-05-06.md` (crear)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- Conteo de auditoria.

**Implementacion**:
1. Listar TODO/FIXME por archivo.
2. Clasificar cada uno como `scaffold intentional`, `convert to task` o `remove`.
3. Crear nuevas microtareas solo para los `convert to task`.

**Criterio de aceptacion**:
- [x] Todos los TODO/FIXME tienen clasificacion.
- [x] El backlog no mezcla TODOs intencionales con deuda productiva.

**Out of scope**:
- No implementar fixes de TODO.

**Comando de verificacion**:

```powershell
cd app_inteligencia
Get-ChildItem -Path '.\apps\web\src','.\packages\core\src' -Recurse -Include *.ts,*.tsx -File |
  Where-Object { $_.FullName -notmatch '\\__tests__\\|\\__smoke__\\' } |
  Select-String -Pattern 'TODO|FIXME'
```

## Prioridad P4 - UX Funcional

### T-PUL-14 - [L2] QA navegacion y estados de pantallas principales

**Status**: done (2026-05-06)

**Contexto**: tests unitarios pasan, pero falta validacion funcional visible.

**Archivos**:
- `qa/NAVIGATION-QA-2026-05-06.md` (crear)

**Dependencias**: T-PUL-01.

**Plantillas / referencias**:
- `qa/REPORT-2026-05-05.md` si existe.

**Implementacion**:
1. Levantar `npm run dev:web`.
2. Validar `/`, `/snapshots`, `/cases`, `/brain`, `/settings`, `/admin`, `/admin/health`, `/admin/tutorials`, `/admin/skill-gaps`, `/admin/security`, `/tools/web-builder`.
3. Registrar status esperado, loading, empty, error, permisos y botones principales.
4. Capturar screenshot solo si hay defecto visual o flujo dudoso.

**Criterio de aceptacion**:
- [x] Reporte QA por pantalla.
- [x] Cada defecto genera una microtarea nueva con ruta exacta.

**Out of scope**:
- No corregir UI en esta tarea.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run dev:web
```

## Prioridad P5 - Operacion

### T-PUL-15 - [L2] Separar health de readiness o documentar semantica actual

**Status**: done (2026-05-06)

**Contexto**: `/api/health` devuelve 503 si faltan Gemini/GHL env vars aunque la app pueda estar viva.

**Archivos**:
- `apps/web/src/app/api/health/route.ts` (modificar)
- `apps/web/src/app/api/ready/route.ts` (crear si se separa)
- `docs/ops/uptime-monitoring.md` (modificar)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- `apps/web/src/app/api/health/route.ts`.
- `docs/ops/uptime-monitoring.md`.

**Implementacion**:
1. Decidir liveness/readiness.
2. Si se separa, `/api/health` solo valida proceso/DB minima y `/api/ready` valida integraciones.
3. Documentar que endpoint debe usar UptimeRobot/BetterStack.

**Criterio de aceptacion**:
- [x] Monitoreo externo no marca caida total por integracion opcional.
- [x] Docs explican semantica.

**Out of scope**:
- No agregar proveedor de monitoreo.

**Comando de verificacion**:

```bash
cd app_inteligencia && npm run test --workspace=web -- health
```

### T-PUL-16 - [L1] Documentar secrets requeridos para smoke y crons

**Contexto**: workflows smoke/audit dependen de secrets y notificaciones que no estan centralizados.

**Archivos**:
- `docs/ops/secrets.md` (crear)
- `docs/ops/uptime-monitoring.md` (modificar si corresponde)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- `.github/workflows/smoke.yml`.
- `.github/workflows/audit.yml`.
- Cron routes.

**Implementacion**:
1. Listar secrets requeridos: `GHL_API_KEY`, `GHL_LOCATION_ID`, `SLACK_WEBHOOK`, `CRON_SECRET`, `GEMINI_API_KEYS`, GHL OAuth/secrets si aplican.
2. Indicar que endpoints cron deben fallar cerrados si falta `CRON_SECRET`.
3. Agregar instrucciones de validacion local sin exponer secretos.

**Criterio de aceptacion**:
- [ ] Documento existe y cubre workflows + crons.
- [ ] No incluye valores reales.

**Out of scope**:
- No tocar `.env`.

**Comando de verificacion**:

```bash
cd app_inteligencia && Test-Path .\docs\ops\secrets.md
```

### T-PUL-17 - [L2] Persistir overrides del snapshot dry-run/diff

**Contexto**: la clasificacion TODO detecto que `/snapshots/[id]` simula overrides, pero no deja persistencia ni continuidad clara hacia diff/deploy.

**Archivos**:
- `apps/web/src/app/snapshots/[id]/page.tsx` (modificar)
- `apps/web/src/app/api/snapshots/dry-run/route.ts` (revisar)

**Dependencias**: T-PUL-11 recomendado.

**Implementacion**:
1. Definir si overrides viven en URL/state temporal o draft persistido.
2. Mantener aislamiento por `locationId`.
3. Dar feedback visible al usuario cuando se aplican o guardan overrides.

**Criterio de aceptacion**:
- [ ] El usuario puede continuar de dry-run a diff/deploy sin perder overrides.
- [ ] `npm run test --workspace=web -- snapshots` pasa.

**Out of scope**:
- No redisenar todo el editor de snapshots.

### T-PUL-18 - [L2] Enriquecer close-detector con metadatos de tool calls

**Contexto**: el close-detector solo mira texto/tiempo; falta usar metadatos de tools cuando esten disponibles.

**Archivos**:
- `apps/web/src/lib/auto-lesson/close-detector.ts` (modificar)
- tests de auto-lesson correspondientes (modificar/crear)

**Dependencias**: ninguna.

**Implementacion**:
1. Extender `CloseDetectorInput` con metadatos opcionales.
2. Ajustar heuristica sin romper compatibilidad actual.
3. Cubrir casos con herramientas ejecutadas y sin herramientas.

**Criterio de aceptacion**:
- [ ] La heuristica mejora precision sin cerrar falsos positivos obvios.
- [ ] `npm run test --workspace=web -- auto-lesson` pasa.

**Out of scope**:
- No cambiar schema DB en esta tarea salvo plan explicito.

### T-PUL-19 - [L2] Definir politica de metricas historicas de performance

**Contexto**: `metrics.ts` registra mediciones, pero no define historia consultable por usuario/location.

**Archivos**:
- `apps/web/src/lib/metrics.ts` (revisar)
- `docs/ops/metrics.md` (crear si se documenta decision)

**Dependencias**: ninguna.

**Implementacion**:
1. Decidir DB, proveedor externo o logs estructurados como fuente historica.
2. Definir retencion y redaccion de datos sensibles.
3. Implementar solo despues de una decision documentada.

**Criterio de aceptacion**:
- [ ] Existe politica clara para metricas historicas.
- [ ] No se persisten prompts, tokens ni datos sensibles.

**Out of scope**:
- No agregar proveedor nuevo sin aprobacion.

### T-PUL-20 - [L2] Corregir drift de schema SQLite para learning/security

**Status**: done (2026-05-06)

**Contexto**: QA navegada detecto 500 por tablas faltantes en DB local: `auto_lesson_metric`, `skill_suggestion` y `security_event`.

**Archivos**:
- `apps/web/src/lib/db/schema.ts` (referencia)
- `apps/web/drizzle.config.ts` (revisar)
- scripts/migraciones o docs de setup DB (modificar/crear)

**Dependencias**: ninguna.

**Implementacion**:
1. Definir flujo unico para que `sqlite.db` local tenga tablas Phase 19/20/23.
2. Asegurar que `npm run db:push --workspace=web` o script equivalente deje schema completo.
3. Documentar comando de recuperacion cuando una DB local queda vieja.

**Criterio de aceptacion**:
- [x] DB local nueva o actualizada tiene `auto_lesson_metric`, `skill_suggestion` y `security_event`.
- [x] No hay 500 por `no such table` en rutas auditadas.

**Verificacion**:

```bash
npm run db:push --workspace=web
npm run test --workspace=web
```

### T-PUL-21 - [L2] Hacer resilientes endpoints admin/learning ante tablas opcionales ausentes

**Status**: done (2026-05-06)

**Contexto**: `/api/lessons`, `/api/admin/auto-lesson-precision`, `/api/admin/skill-gaps` y `/api/admin/security` fallan con 500 si la DB local esta desactualizada.

**Archivos**:
- `apps/web/src/app/api/lessons/route.ts`
- `apps/web/src/app/api/admin/auto-lesson-precision/route.ts`
- `apps/web/src/app/api/admin/skill-gaps/route.ts`
- `apps/web/src/app/api/admin/security/route.ts`

**Dependencias**: T-PUL-20 recomendado.

**Implementacion**:
1. Decidir si estos endpoints deben fallar con error claro de migracion o degradar a lista vacia.
2. Evitar respuestas 500 vacias en pantallas admin.
3. Agregar tests de DB incompleta si se elige fallback.

**Criterio de aceptacion**:
- [x] Las pantallas `/brain`, `/admin/health`, `/admin/skill-gaps` y `/admin/security` muestran estado accionable, no error silencioso.
- [x] Tests cubren al menos un caso de tabla ausente o migracion requerida.

**Verificacion**:

```bash
npm run test --workspace=web -- lessons admin
```

### T-PUL-22 - [L1] Reconciliar `/login` publico con la UI real de signin

**Status**: done (2026-05-06)

**Contexto**: `proxy.ts` trata `/login` como publico, pero `/login` devuelve 404. Las rutas sin sesion redirigen a `/api/auth/signin`.

**Archivos**:
- `apps/web/src/proxy.ts`
- `apps/web/src/app/login/page.tsx` (crear si se decide UI propia)

**Dependencias**: ninguna.

**Implementacion**:
1. Elegir una fuente: `/login` propia o `/api/auth/signin` de NextAuth.
2. Si se mantiene `/login`, crear pagina y form/links correctos.
3. Si no, quitar excepcion publica muerta y asegurar redirects consistentes.

**Criterio de aceptacion**:
- [x] `/login` no devuelve 404 o deja de estar referenciada como ruta publica.
- [x] Usuario sin sesion recibe una pantalla de login usable.

**Verificacion**:

```bash
npm run build:web
```

### T-PUL-23 - [L1] Agregar smoke QA navegable sin dependencia nueva

**Status**: done (2026-05-06)

**Contexto**: Sprint 4 no pudo usar Playwright ni browser tool callable; la validacion se hizo con fetch autenticado manual.

**Archivos**:
- `scripts/navigation-smoke.ts` (crear)
- `package.json` (script opcional)

**Dependencias**: ninguna.

**Implementacion**:
1. Automatizar login credentials local via NextAuth csrf.
2. Validar status/redirects de rutas principales y endpoints GET.
3. Emitir reporte JSON/Markdown simple.

**Criterio de aceptacion**:
- [x] Un comando local reproduce la pasada de Sprint 4.
- [x] No requiere instalar Playwright ni nuevas dependencias.

**Verificacion**:

```bash
npm run typecheck
```

### T-PUL-24 - [L1] Revisar umbral de memoria de `/api/ready`

**Status**: done (2026-05-06)

**Contexto**: QA local vio `/api/ready` en 503 por memoria (`heapUsed / heapTotal > 0.9`) aunque `/api/health` estaba OK.

**Archivos**:
- `apps/web/src/lib/health-checks.ts`
- `docs/ops/uptime-monitoring.md`

**Dependencias**: T-PUL-15.

**Implementacion**:
1. Decidir si readiness debe incluir memoria dura o solo warning.
2. Ajustar umbral/semantica para evitar falsos degraded en dev.
3. Documentar que `/api/health` es el endpoint de uptime externo.

**Criterio de aceptacion**:
- [x] `/api/ready` no produce degraded falso en entorno local sano o lo documenta claramente.
- [x] Tests de health/readiness siguen verdes.

**Verificacion**:

```bash
npm run test --workspace=web -- health
```

## Orden Sugerido

1. T-PUL-01
2. T-PUL-02
3. T-PUL-04
4. T-PUL-05
5. T-PUL-06
6. T-PUL-09
7. T-PUL-10
8. T-PUL-11/T-PUL-12/T-PUL-13 para Sprint 3 de calidad tecnica
9. T-PUL-16 para documentar secrets operativos de smoke/crons
10. T-PUL-17/T-PUL-18/T-PUL-19 por disponibilidad
