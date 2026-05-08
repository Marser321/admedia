# PHASE 30 — Production Migration & Go-Live Checklist

> **Estado**: 📋 ready (ejecutable como secuencia ordenada)
> **Predecesoras**: PHASE-22 (CI), PHASE-23 (security), PHASE-25 (logger), PHASE-29 (deuda técnica resuelta)
> **Owner sugerido**: humano (Mario) + L1 para los pasos mecánicos
> **Decisiones referenciadas**: D-AUD, D-08, D-LEARN

---

## 🎯 Contexto

Hoy el sistema corre en local. Para llevarlo a producción con clientes externos hay que ejecutar una **secuencia ordenada** de pasos: provisionar infra, migrar DB, configurar secretos, deploy, verificar, abrir tráfico real, monitorear primera semana.

Esta fase es un **checklist ejecutable**, no un proyecto de programación. Cada paso tiene comando exacto + criterio de aceptación + rollback plan.

**Audiencia**: Mario + cualquier L1/L2 que asista en la migración.

---

## 📋 Pre-flight checks (1 hora antes del go-live)

### T-30.1 [L1] — Validar baseline técnico

Ejecutar y dejar evidencia:
```bash
cd app_inteligencia
npm run typecheck  # debe estar verde
npm run test       # debe estar verde (al menos en suites críticas)
npm run smoke:navigation  # debe pasar
npm run validate:visual   # manifest OK
```

Capturar output en `docs/go-live/preflight-YYYY-MM-DD.log`. Si alguno falla, **abortar** go-live y abrir tickets bloqueantes.

**Acceptance**: log archivado + 4 verdes.

---

### T-30.2 [L1] — Snapshot de la DB de dev (rescate por si rollback)

```bash
cd app_inteligencia
npx tsx scripts/backup-sqlite.ts
ls -lh backups/sqlite-*.db | tail -1  # confirmar archivo creado
```

Subir el `.db` a un blob storage privado (S3, R2, Drive) para tener punto de retorno.

**Acceptance**: backup en cloud storage + URL guardada en runbook.

---

## 📋 Provisioning de infraestructura

### T-30.3 [L1+humano] — Crear proyecto Vercel

1. Login en vercel.com con cuenta de AD Media Solution.
2. **New Project** → import del repositorio Git.
3. **Root Directory**: `apps/web`
4. **Framework Preset**: Next.js (auto-detect)
5. **Build Command** (ya en vercel.json): `cd ../.. && npm run build:web`
6. **Install Command** (ya en vercel.json): `cd ../.. && npm install`
7. NO hacer deploy todavía — primero configurar env vars (T-30.5).

**Acceptance**: proyecto Vercel creado con repo enlazado.

---

### T-30.4 [L1+humano] — Provisionar Postgres con pgvector

**Opción A — Neon (recomendado para start)**:
1. Crear cuenta neon.tech (free tier permite 0.5GB).
2. New Project → región más cercana al cliente (US East por default).
3. Conectar branch `main` (production).
4. En el SQL Editor:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
5. Copiar `DATABASE_URL` (pooled) a un password manager.

**Opción B — Vercel Postgres**:
1. En el proyecto Vercel → Storage → Create → Postgres.
2. Region: same as project.
3. Después de creado, en SQL editor:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```

**Aplicar schema**:
```bash
cd apps/web
APP_DATABASE_DRIVER=postgres DATABASE_URL="postgres://..." npm run db:push
```

Verificar tablas con:
```sql
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
```
Esperado: `user`, `account`, `session`, `conversation`, `message`, `lesson`, `action_log`, `auto_lesson_metric`, `skill_suggestion`, `prompt_version`, `learning_proposal`, `request_metric`, `security_event`, `webhook_event`, `custom_snapshot`, `snapshot_draft`.

**Acceptance**: 16+ tablas creadas + extensión `vector` presente.

---

### T-30.5 [L1+humano] — Configurar variables de entorno en Vercel

En Vercel → Project → Settings → Environment Variables. Configurar para `Production`:

| Variable | Valor | Notas |
|---|---|---|
| `DATABASE_URL` | Postgres connection string (pooled) | De T-30.4 |
| `APP_DATABASE_DRIVER` | `postgres` | Forzar PG en prod |
| `LESSON_STORE` | `pgvector` | Usar pgvector en prod |
| `POSTGRES_URL` | mismo que DATABASE_URL | Para core-bridge |
| `GEMINI_API_KEYS` | `key1,key2,key3` | 3 keys mínimo (rotación 429) |
| `GHL_API_KEY` | API key de marketplace app | NO la del cliente — la app de AD Media |
| `GHL_LOCATION_ID` | locationId de la sub-cuenta de testing | Para internals |
| `GHL_BASE_URL` | `https://services.leadconnectorhq.com` | |
| `GHL_API_VERSION` | `2021-07-28` | |
| `GHL_CLIENT_ID` | OAuth marketplace app | |
| `GHL_CLIENT_SECRET` | OAuth marketplace secret | encrypted |
| `GHL_WEBHOOK_SECRET` | random 32-byte hex | `openssl rand -hex 32` |
| `AUTH_SECRET` | random 32-byte hex | `openssl rand -hex 32` |
| `NEXTAUTH_URL` | `https://<tu-dominio>.com` | URL pública |
| `SECRETS_ENCRYPTION_KEY` | random 32-byte hex | `openssl rand -hex 32` — **GUARDAR EN SAFE** |
| `CRON_SECRET` | random 32-byte hex | Vercel inyecta automático también |
| `LOG_LEVEL` | `info` | `debug` solo si troubleshooting |
| `SENTRY_DSN` | (opcional) | Si T-25.5 hecho |

**⚠️ Crítico**: `SECRETS_ENCRYPTION_KEY` no se puede perder — sin ella todos los tokens encriptados son irrecuperables. Guardar en password manager + safe físico.

**Acceptance**: 16+ env vars configuradas, screenshot del panel Vercel.

---

### T-30.6 [L1+humano] — Configurar OAuth GHL Marketplace

1. Login en https://marketplace.gohighlevel.com con cuenta de AD Media.
2. Create New App:
   - Name: "Inteligencia GHL"
   - Redirect URL: `https://<dominio>/api/auth/callback/ghl`
   - Scopes (mínimo):
     - contacts.readonly, contacts.write
     - opportunities.readonly, opportunities.write
     - workflows.readonly
     - calendars.readonly
     - locations.readonly
     - users.readonly
3. Webhook URL: `https://<dominio>/api/webhooks/ghl`
   - Events: ContactCreate, ContactUpdate, OpportunityStatusUpdate, AppointmentCreate
4. Copiar `Client ID` y `Client Secret` a Vercel env vars (T-30.5).

**Acceptance**: app marketplace creada + webhooks configurados + secret guardado.

---

## 📋 Deploy

### T-30.7 [L1] — Deploy inicial a Vercel

```bash
# Desde CLI
cd app_inteligencia
vercel --prod
```

O en Vercel UI: Production deploy.

**Esperar**: build verde (3-5 min). Si falla, ver logs y ticket bloqueante.

**Verificar post-deploy**:
```bash
curl https://<dominio>/api/health
```
Esperado: `{"status":"ok","checks":{"db":{"ok":true},"gemini":{"ok":true},"ghl":{"ok":true}},"timestamp":"..."}`

Si `db.ok=false` → revisar DATABASE_URL.
Si `gemini.ok=false` → revisar GEMINI_API_KEYS.
Si `ghl.ok=false` → revisar GHL_API_KEY + GHL_LOCATION_ID.

**Acceptance**: build verde + health 200 + 3 checks ok.

---

### T-30.8 [L1+humano] — Crear primer usuario internal (Mario)

```bash
# Localmente, contra la DB de prod
APP_DATABASE_DRIVER=postgres DATABASE_URL="..." npm run db:seed --workspace=web
```

O ejecutar manualmente:
```sql
INSERT INTO "user" (id, email, name, role, hashed_password)
VALUES (
  gen_random_uuid(),
  'mario@admedia.com',
  'Mario',
  'internal',
  '$2b$10$...'  -- bcrypt hash de la password
);
```

Generar password hash:
```bash
node -e "console.log(require('bcryptjs').hashSync('TU_PASSWORD', 10))"
```

**Acceptance**: login en `https://<dominio>/login` con credenciales funciona.

---

### T-30.9 [L1+humano] — Smoke test post-deploy en prod

Login con Mario → ejecutar manualmente:
1. `/` → enviar "Listá mis pipelines de la sub-cuenta de testing" → respuesta real de Gemini con datos de GHL.
2. `/snapshots` → ver 4 base + 0 customs.
3. `/cases` → ver al menos 1 conversación recién creada.
4. `/admin/health` → green.
5. `/admin/metrics` (si T-28.4 hecho) → al menos un row.

Si algo falla → diagnóstico en `/admin/health` + Vercel logs.

**Acceptance**: 5 pantallas validadas, screenshots en `docs/go-live/postdeploy-YYYY-MM-DD/`.

---

## 📋 Crons + Webhooks

### T-30.10 [L1] — Verificar crons activos

En Vercel → Project → Settings → Cron Jobs.

Esperado: 7 crons listados (auto-lesson cada 30min, daily-briefing cada día 11am UTC, etc.). Si no aparecen → revisar `apps/web/vercel.json` y re-deploy.

**Test manual de un cron**:
```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<dominio>/api/cron/auto-lesson
```
Esperado: `{"extracted":0,"scanned":N}`.

**Acceptance**: 7 crons en Vercel + test manual de uno con respuesta válida.

---

### T-30.11 [L1+humano] — Activar webhook de GHL

En GHL Marketplace App (T-30.6) → enable webhook.

**Test**:
1. En la sub-cuenta de testing, crear un contacto manualmente.
2. Verificar en `/admin/webhooks` que el evento `ContactCreate` apareció.
3. Verificar logs Vercel: `[Webhook Received] Location: ..., Type: ContactCreate`.

**Acceptance**: webhook recibido + persistido en DB con status `processed`.

---

## 📋 Cliente piloto

### T-30.12 [L1+humano] — Onboardear primer cliente piloto

Ver **PHASE-32: Customer Onboarding Playbook** para el flujo paso a paso.

Resumen:
1. Cliente piloto firma acuerdo (1 cliente friendly).
2. Cliente recibe link único de OAuth GHL.
3. Cliente autoriza app → cuenta creada en DB con role=client.
4. Cliente entra al chat → primer mensaje.
5. Mario monitorea desde `/admin` la primera hora.

**Acceptance**: 1 cliente externo loguea, ejecuta 5+ skills en su locationId, sin errores 500.

---

## 📋 Monitoreo primera semana

### T-30.13 [L1+humano] — Daily check primer 7 días

Cada día 9am, Mario revisa:
- `/admin/health` → todos verdes
- `/admin/metrics` → no spike de errores >5%
- `/admin/security` → no eventos `cross_tenant_attempt`
- Sentry → 0 errores P0
- Logs de cron `auto-lesson` → extracciones generadas en `/brain`

Si algo está rojo → ver **PHASE-31: Incident Response Runbook**.

**Acceptance**: 7 días con < 1% error rate y 0 incidentes P0.

---

## 🛟 Rollback plan

Si en cualquier paso falla y no hay fix < 1 hora:

1. **Vercel rollback**: Project → Deployments → previous deploy → Promote to Production. (1 click, < 1 min).
2. **DB rollback**: si schema rompió migración → restaurar desde backup T-30.2 → re-deploy versión anterior.
3. **Notificar clientes** por email genérico ("estamos haciendo mantenimiento, vuelve en X horas").
4. **Postmortem** dentro de 48h en `docs/incidents/POSTMORTEM-YYYY-MM-DD.md`.

---

## 📦 Definition of Done

- [ ] Todos los preflight checks verdes
- [ ] Backup pre-go-live en cloud storage
- [ ] Vercel project + Postgres + OAuth GHL configurados
- [ ] 16+ env vars en Vercel
- [ ] Deploy verde + `/api/health` 200
- [ ] Mario logueado como internal
- [ ] 5 pantallas core validadas con screenshots
- [ ] 7 crons activos + 1 testeado manual
- [ ] Webhook GHL recibe events end-to-end
- [ ] 1 cliente piloto onboardeado
- [ ] 7 días de monitoreo sin P0
- [ ] Postmortem si hubo incidentes

## 📊 Tiempo estimado total

- Preflight + provisioning: ~3-4h
- Deploy + smoke: ~1-2h
- Cliente piloto onboarding: ~1h (después de PHASE-32 lista)
- Monitoreo primera semana: ~30min/día por 7 días = ~3.5h

**Total**: ~8-10h de Mario + L1 acompañando.

## ⚠️ Anti-patrones

- ❌ Saltarse el preflight ("igual sé que está verde")
- ❌ NO guardar `SECRETS_ENCRYPTION_KEY` en password manager → tokens irrecuperables
- ❌ Deploy con env vars faltantes → crashes intermitentes
- ❌ Onboardear 5 clientes el primer día → si rompe, hay 5 personas enojadas
- ❌ NO documentar postmortem → próxima vez se repite el bug
