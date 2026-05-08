# Hoja de Ruta Manual MVP - Inteligencia CRM V1 Interna

Ultima actualizacion: 2026-05-08

Esta hoja de ruta cubre solo las acciones manuales necesarias para completar el MVP como consola interna protegida. El codigo local ya paso los gates principales; lo pendiente es configurar infraestructura, secretos, preview, pruebas con datos reales y decision Go/No-Go.

## Estado de Partida

- App web: Next.js en `apps/web`.
- Proyecto Vercel correcto: `inteligencia-crm-web`.
- Root Vercel esperado: `apps/web`.
- Build esperado: `cd ../.. && npm run build:web`.
- Node esperado: `24.x`.
- Modo MVP: consola interna V1, sin portal multi-cliente.
- Auth de app: `AUTH_BACKEND=internal`.
- Barrera principal de acceso: Vercel Protection.
- Webhooks: ingesta en `/api/webhooks/ghl`, procesamiento confiable en `/api/cron/webhooks/retry`.

## Checklist Manual

### 1. Crear checkpoint antes de tocar produccion

- [ ] Revisar el estado actual:

```bash
git status
```

- [ ] Crear rama de cierre:

```bash
git checkout -b mvp/v1-preview
```

- [ ] Crear commit checkpoint con el estado verde actual.
- [ ] Subir la rama.
- [ ] Abrir PR o preview antes de mergear a `main`.

Evidencia a guardar:

- Rama:
- Commit:
- PR:

### 2. Verificar el proyecto Vercel correcto

En Vercel, usar solamente el proyecto `inteligencia-crm-web`.

Confirmar en Project Settings:

- [ ] Framework: `Next.js`
- [ ] Root Directory: `apps/web`
- [ ] Node.js Version: `24.x`
- [ ] Install Command: `cd ../.. && npm install`
- [ ] Build Command: `cd ../.. && npm run build:web`

No usar `admedia-telegram-adapter` para la web.

Evidencia a guardar:

- Captura o nota de settings Vercel:

### 3. Activar Vercel Protection

- [ ] Entrar a Vercel Project Settings.
- [ ] Activar Deployment Protection.
- [ ] Para preview, usar `Standard Protection` con `Vercel Authentication`.
- [ ] Para produccion interna real, usar `All Deployments` si el plan lo permite.
- [ ] Validar desde ventana incognito que una persona no autenticada no puede entrar.

No usar datos reales de GHL hasta pasar esta prueba.

Evidencia a guardar:

- Protection scope:
- Protection method:
- Resultado incognito:

### 4. Configurar variables de entorno en Vercel

Configurar primero en `Preview` y luego replicar en `Production` cuando preview este validado.

```env
AUTH_BACKEND=internal
ACCESS_PROTECTION=vercel
WEBHOOK_BACKEND=insforge
APP_DATABASE_DRIVER=postgres
LESSON_STORE=pgvector
DATABASE_URL=
POSTGRES_URL=
NEXT_PUBLIC_INSFORGE_BASE_URL=
NEXT_PUBLIC_INSFORGE_ANON_KEY=
GEMINI_API_KEYS=
AI_TEXT_PROVIDER=gemini
AI_FALLBACK_ORDER=gemini,groq,openrouter
GROQ_API_KEY=
GROQ_MODEL=qwen/qwen3-32b
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openai/gpt-oss-120b:free
AI_REQUEST_TIMEOUT_MS=30000
AI_MAX_OUTPUT_TOKENS=1200
GHL_API_KEY=
GHL_LOCATION_ID=
GHL_BASE_URL=https://services.leadconnectorhq.com
GHL_API_VERSION=2021-07-28
GHL_CLIENT_ID=
GHL_CLIENT_SECRET=
SECRETS_ENCRYPTION_KEY=
CRON_SECRET=
NEXTAUTH_SECRET=
NEXTAUTH_URL=https://preview-o-dominio-final
```

Reglas:

- [ ] Marcar secretos sensibles como sensitive si Vercel lo permite.
- [ ] `POSTGRES_URL` debe apuntar al mismo valor que `DATABASE_URL` mientras `LESSON_STORE=pgvector`.
- [ ] `NEXTAUTH_URL` debe coincidir con el dominio que se esta probando.
- [ ] Redeployar despues de cambiar envs; Vercel no aplica envs nuevas a deployments anteriores.

Evidencia a guardar:

- Preview envs cargadas:
- Production envs cargadas:
- Redeploy despues de envs:

### 5. Configurar GitHub Actions Secrets

En GitHub repo settings, agregar:

```env
VERCEL_TOKEN=
VERCEL_ORG_ID=team_FRfgXaF56p9Zf6cog6ZFSz5g
VERCEL_PROJECT_ID=prj_oKS4jxoNASB6bPwf6nbFKyW24XeC
```

Mantener tambien si los workflows actuales los usan:

```env
GHL_API_KEY=
GHL_LOCATION_ID=
SLACK_WEBHOOK=
```

Evidencia a guardar:

- Secrets de Vercel cargados:
- Secrets de smoke/audit cargados:

### 6. Preparar InsForge

- [ ] Confirmar backend InsForge activo.
- [ ] Confirmar `baseUrl`.
- [ ] Confirmar `anonKey`.
- [ ] Confirmar conexion Postgres para `DATABASE_URL` y `POSTGRES_URL`.
- [ ] Confirmar tablas esperadas:

```text
profiles
conversations
messages
lessons
action_logs
custom_snapshots
snapshot_deployments
webhook_events
auto_lesson_metrics
skill_suggestions
prompt_versions
learning_proposals
skill_usage_metrics
security_events
request_metrics
snapshot_drafts
```

Regla de seguridad:

- [ ] No modificar codigo InsForge hasta ejecutar primero los docs MCP: `instructions`, `auth-sdk-typescript`, `db-sdk-typescript`.

Evidencia a guardar:

- Backend URL:
- Tablas verificadas:
- Postgres URL cargada en Vercel:

### 7. Crear preview deploy

- [ ] Push de la rama `mvp/v1-preview`.
- [ ] Esperar Preview Deployment en Vercel.
- [ ] Confirmar que build pasa.
- [ ] Si GitHub Actions corre, confirmar que pasan:

```bash
npm run lint --workspace=web
npm run typecheck
npm run test --workspace=@inteligencia/core
npm run test --workspace=web
npm run validate:visual
npm run build:web
```

Evidencia a guardar:

- Preview URL:
- Build status:
- Actions status:

### 8. Validar preview manualmente

Abrir preview autenticado por Vercel y probar:

- [ ] `/es`
- [ ] `/es/snapshots`
- [ ] `/es/snapshots/gimnasios`
- [ ] `/es/cases`
- [ ] `/es/brain`
- [ ] `/es/settings`
- [ ] `/es/admin/health`
- [ ] `/es/admin/deployments`
- [ ] `/es/admin/metrics`
- [ ] `/es/admin/webhooks`
- [ ] `/es/tools/web-builder`
- [ ] `/api/health`
- [ ] `/api/ready`

Criterios:

- [ ] `/api/health` responde 200.
- [ ] `/api/ready` responde 200.
- [ ] Las rutas principales renderizan sin errores criticos.
- [ ] La proteccion de Vercel aparece antes de la app para usuarios no autorizados.

Evidencia a guardar:

- Resultado `/api/health`:
- Resultado `/api/ready`:
- Rutas verificadas:

### 9. Validar GHL Settings

- [ ] Entrar a `/es/settings`.
- [ ] Confirmar que muestra `Token por entorno` o `Token guardado`.
- [ ] Guardar una configuracion usando una location de prueba.
- [ ] Confirmar que el token no queda visible despues de guardar.
- [ ] Si hay cuentas guardadas, abrir el selector de cliente activo en sidebar y confirmar switch sin exponer tokens.
- [ ] Confirmar que no se opera contra una cuenta cliente real en esta primera prueba.

Evidencia a guardar:

- Location de prueba:
- Estado mostrado:
- Token no visible despues de guardar:

### 10. Validar snapshots

- [ ] Entrar a `/es/snapshots/gimnasios`.
- [ ] Ejecutar preview o dry-run.
- [ ] Click en deploy y confirmar que aparece el modal pre-deploy con diff antes de ejecutar.
- [ ] Revisar recursos que se van a crear o modificar.
- [ ] Hacer deploy controlado solo contra `GHL_LOCATION_ID` de prueba.
- [ ] Confirmar en GHL que los recursos esperados aparecen correctamente.
- [ ] Entrar a `/es/admin/deployments` y confirmar que el deploy aparece en auditoria.

Criterios:

- [ ] Dry-run no rompe.
- [ ] Deploy usa `locationId` explicito o location de prueba.
- [ ] No se despliega contra clientes reales por accidente.

Evidencia a guardar:

- Snapshot probado:
- Resultado dry-run:
- Resultado deploy:
- Recursos confirmados en GHL:

### 11. Configurar webhook GHL

En GHL, crear webhook apuntando a:

```text
https://preview-o-dominio/api/webhooks/ghl
```

Eventos minimos recomendados:

- [ ] Contact create/update.
- [ ] Opportunity update.

Prueba:

- [ ] Enviar evento fake o real de prueba.
- [ ] Confirmar respuesta:

```json
{ "success": true, "eventId": "...", "status": "queued" }
```

- [ ] Confirmar en `/es/admin/webhooks` que aparece como `pending`, `processed` o `failed`.
- [ ] Confirmar que `/api/cron/webhooks/retry` procesa pendientes.

Evidencia a guardar:

- Webhook URL:
- Evento probado:
- Event ID:
- Estado final:

### 12. Decision Go/No-Go MVP

Go si todo esto es verdadero:

- [ ] Vercel Protection bloquea acceso publico.
- [ ] Preview tiene `/api/health` en 200.
- [ ] Preview tiene `/api/ready` en 200.
- [ ] Snapshots dry-run funciona.
- [ ] Deploy controlado de snapshot funciona en location de prueba.
- [ ] Settings GHL no expone secretos.
- [ ] Webhook ingest + retry funciona.
- [ ] Admin health muestra estado entendible.

No-Go si cualquiera de estos ocurre:

- [ ] Produccion queda publica.
- [ ] `/api/ready` falla por envs criticas.
- [ ] GHL real no fue probado con location de prueba.
- [ ] Webhooks quedan en `pending` o `failed` sin explicacion.

Decision:

- [ ] Go
- [ ] No-Go

Notas:

```text

```

## Pendientes no bloqueantes para MVP

- T-ROB-05: traduccion editorial completa.
- Limpieza fina de warnings/logs residuales. T-ROB-06 ya quedo clasificado en `docs/audits/TODO-LOGS-ROBUSTEZ-2026-05-08.md`.
- Reducir warnings de lint; hoy no bloquean porque son 0 errores.
- Resolver vulnerabilidades moderadas de audit cuando no implique downgrade o breaking change.

## Referencias

- `DEPLOYMENT.md`
- `docs/ops/secrets.md`
- `docs/ops/vercel-prebuilt.md`
- `STATE.md`
- Vercel Deployment Protection: https://vercel.com/docs/security/deployment-protection
- Vercel Environment Variables: https://vercel.com/docs/projects/environment-variables
