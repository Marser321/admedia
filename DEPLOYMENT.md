# Guia de Despliegue - Inteligencia CRM

Esta guia deja documentado el objetivo productivo acordado para V1: Vercel para la web Next.js y crons, consola interna protegida por Vercel Protection, InsForge como BaaS progresivo, y Tailwind CSS 3.4.

Para ejecutar el cierre manual del MVP paso a paso, usar `docs/ops/mvp-manual-roadmap.md` como checklist operativo.

## 1. Estado actual

- La web vive en `apps/web`, pero depende del workspace `packages/core`.
- El proyecto Vercel existente `admedia-telegram-adapter` no debe usarse para la web.
- V1 no es portal multi-cliente: es una consola interna para operar snapshots y configuraciones GHL.
- InsForge MCP ya quedo configurado en Codex via stdio local con `@insforge/mcp@latest`; reiniciar Codex Desktop deberia exponer sus tools directamente.
- El repo ya tiene build monorepo, Tailwind 3.4, lint compatible con Next 16, rutas cron existentes, SDK InsForge y repositorios base.
- El adaptador Telegram queda aislado fuera de los workspaces del deploy web V1.

## 2. Proyecto Vercel correcto

Crear un proyecto Vercel nuevo y separado para la web:

- Repo: `Marser321/admedia`
- Framework: Next.js
- Root Directory: `apps/web`
- Install Command: `cd ../.. && npm install`
- Build Command: `cd ../.. && npm run build:web`
- Node.js: 24.x

Esta combinacion permite que Vercel detecte Next.js desde `apps/web`, pero instala y compila desde el root para resolver los workspaces del monorepo.

## 3. Variables de entorno

Configurar en Vercel Production y Preview:

```env
NEXT_PUBLIC_INSFORGE_BASE_URL=
NEXT_PUBLIC_INSFORGE_ANON_KEY=
AUTH_BACKEND=internal
ACCESS_PROTECTION=vercel
WEBHOOK_BACKEND=insforge
APP_DATABASE_DRIVER=postgres
DATABASE_URL=
POSTGRES_URL=
LESSON_STORE=pgvector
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
NEXTAUTH_URL=https://tu-dominio.vercel.app
SENTRY_DSN=
```

`AUTH_BACKEND=internal` es el modo V1 recomendado y solo es valido en produccion si Vercel Protection esta activo y `ACCESS_PROTECTION=vercel`. `AUTH_BACKEND=nextauth` queda como fallback si se reactiva login de app. Cambiar a `AUTH_BACKEND=insforge` solo cuando login UI y sesion InsForge esten completos.

## 4. InsForge

Antes de implementar o modificar codigo InsForge:

1. Ejecutar `fetch-docs("instructions")`.
2. Ejecutar `fetch-docs("auth-sdk-typescript")`.
3. Ejecutar `fetch-docs("db-sdk-typescript")`.
4. Ejecutar docs de storage/functions/AI si esa parte se toca.
5. Usar metadata, base URL y anon key del backend InsForge existente.

Tablas creadas en InsForge: `profiles`, `conversations`, `messages`, `lessons`, `action_logs`, `custom_snapshots`, `snapshot_deployments`, `webhook_events`, `auto_lesson_metrics`, `skill_suggestions`, `prompt_versions`, `learning_proposals`, `skill_usage_metrics`, `security_events`, `request_metrics`, `snapshot_drafts`.

## 5. Crons

El proyecto asume Vercel Pro. `apps/web/vercel.json` registra:

- `/api/cron/auto-lesson`
- `/api/cron/skill-gap-detection`
- `/api/cron/learning-collector`
- `/api/cron/learning-proposer`
- `/api/cron/cleanup`
- `/api/cron/daily-briefing`
- `/api/cron/webhooks/retry`

Todos los cron endpoints validan `Authorization: Bearer ${CRON_SECRET}`.

## 6. Verificacion

Antes de promover a produccion:

```bash
npm install
npm run typecheck
npm run lint --workspace=web
npm run test --workspace=web
npm run build:web
```

En preview/produccion:

- `/api/health` debe responder 200.
- `/api/ready` debe responder 200 cuando Gemini, GHL y backend esten configurados.
- Confirmar que Vercel Protection bloquea acceso publico antes de probar datos reales.
- Chat, historial, snapshots, admin, webhooks y crons deben probarse manualmente.
