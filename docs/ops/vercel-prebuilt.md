# Vercel Prebuilt Deploy

## Proyecto web correcto

Crear un proyecto Vercel nuevo para la app web:

- Name: `inteligencia-crm-web`
- Framework: Next.js
- Root Directory: `apps/web`
- Install Command: `cd ../.. && npm install`
- Build Command: `cd ../.. && npm run build:web`
- Node.js: `24.x`

No reutilizar `admedia-telegram-adapter`: ese proyecto esta configurado como Express y no despliega la app Next.js completa.

## CI/CD

El workflow `.github/workflows/vercel-prebuilt.yml` valida antes de desplegar:

```bash
npm run lint --workspace=web
npm run typecheck
npm run test --workspace=@inteligencia/core
npm run test --workspace=web
npm run validate:visual
vercel pull --environment=production --cwd apps/web
vercel build --prod --cwd apps/web
vercel deploy --prebuilt --prod --cwd apps/web
```

Secrets requeridos en GitHub Actions:

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

El deploy queda bloqueado si falla lint, typecheck, tests, build o los smoke checks de `/api/health` y `/api/ready`.

Antes de usar datos reales de GHL, activar Vercel Protection en el proyecto. V1 usa `AUTH_BACKEND=internal`; no hay portal multi-cliente ni login de app como barrera principal.

## Variables Vercel

Production y Preview deben configurar:

```env
DATABASE_URL=
POSTGRES_URL=
APP_DATABASE_DRIVER=postgres
LESSON_STORE=pgvector
AUTH_BACKEND=internal
ACCESS_PROTECTION=vercel
WEBHOOK_BACKEND=insforge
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
NEXTAUTH_URL=
```

`POSTGRES_URL` debe apuntar al mismo valor que `DATABASE_URL` mientras el lesson store use `pgvector`.
