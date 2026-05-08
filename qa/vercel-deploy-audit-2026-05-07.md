# Auditoria de despliegue Vercel - 2026-05-07

## Resumen ejecutivo

El codigo de `apps/web` compila y corre localmente, pero el deployment actual de Vercel no esta desplegando correctamente la app web Next.js. El unico proyecto Vercel encontrado para el repo `Marser321/admedia` es `admedia-telegram-adapter`, configurado como `express`, con `lambdaRuntimeStats: {"nodejs":1}`. La app web local genera muchas rutas Next/API, por lo que el proyecto Vercel actual no representa la funcionalidad completa.

## Evidencia

- Repo local: `Marser321/admedia`, commit `a0f59c344a33039bdb9513edfd69db4e331e2ecc`.
- Proyecto Vercel asociado al repo: `admedia-telegram-adapter`.
- Vercel project framework: `express`.
- Build log Vercel: ejecuta `vercel build`, instala dependencias y completa sin ejecutar `next build`.
- Deployment actual:
  - `https://admedia-telegram-adapter.vercel.app`
  - `/api/health` devuelve 500
  - `/api/ready` devuelve 500
- Local:
  - `npm run build --workspace=web` pasa.
  - `npm run test --workspace=web` pasa: 24 archivos, 74 tests.
  - `npm run typecheck` pasa.
  - `npm run lint --workspace=web` falla porque `next lint` ya no es valido en Next 16.
  - `next start` local con `.env` actual devuelve 200 en `/api/health` y `/api/ready`.

## Bloqueantes para produccion funcional

1. Proyecto Vercel equivocado o mal configurado
   - El deployment actual esta configurado como Express, no como la web Next.js.
   - Debe crearse/configurarse un proyecto Vercel para `apps/web` o ajustar el actual para ejecutar la build de la web.

2. Variables de entorno incompletas
   - `apps/web/.env.production` solo contiene `GHL_*` y `LESSON_STORE`.
   - El codigo requiere tambien auth, DB, Gemini, crons, OAuth, cifrado y webhooks.

3. Postgres/pgvector no esta cerrado de punta a punta
   - `DEPLOYMENT.md` exige Postgres + pgvector.
   - No hay migraciones versionadas en `apps/web/drizzle`.
   - El codigo usa `DATABASE_URL || POSTGRES_URL` para la DB principal, pero el store pgvector depende especificamente de `POSTGRES_URL`.
   - Si Vercel solo tiene `DATABASE_URL`, la DB puede funcionar y el chat puede fallar al inicializar el lesson store.

4. SQLite/better-sqlite3 no es viable para produccion completa en Vercel
   - El repo aun incluye fallback SQLite y `sqlite.db`.
   - Vercel tiene filesystem efimero; cualquier escritura SQLite no es persistente.

5. Crons incompletos o desalineados
   - `vercel.json` registra 4 crons.
   - Existen mas rutas cron en codigo (`cleanup`, `daily-briefing`, `webhooks/retry`) que no estan en `vercel.json`.
   - Todas dependen de `CRON_SECRET`; si falta, devuelven 503.

6. Webhooks con procesamiento background fragil
   - `/api/webhooks/ghl` persiste el evento y luego dispara `void webhookDispatcher.dispatch(...)`.
   - En serverless, el proceso puede terminar antes de completar ese background dispatch.
   - Ya existe `/api/cron/webhooks/retry`; debe usarse como worker/retry real en Vercel cron.

7. Script de lint roto
   - `apps/web/package.json` usa `next lint`.
   - Con Next 16 falla localmente con: `Invalid project directory provided... apps/web/lint`.

8. Versiones frontend desalineadas con instrucciones del proyecto
   - `AGENTS.md` exige Tailwind CSS 3.4 y no v4.
   - `apps/web/package.json` usa `tailwindcss` v4 y `@tailwindcss/postcss` v4.
   - `apps/web/README.md` dice Next 15, pero `package.json` usa Next 16.2.4.

## Variables minimas para Vercel web

- `DATABASE_URL`
- `POSTGRES_URL` igual a `DATABASE_URL` o cambiar codigo para usar una sola fuente
- `LESSON_STORE=pgvector`
- `GEMINI_API_KEYS` o `GEMINI_API_KEY`
- `GHL_API_KEY`
- `GHL_LOCATION_ID`
- `GHL_BASE_URL`
- `GHL_API_VERSION`
- `GHL_CLIENT_ID`
- `GHL_CLIENT_SECRET`
- `SECRETS_ENCRYPTION_KEY`
- `CRON_SECRET`
- `AUTH_SECRET` y/o `NEXTAUTH_SECRET`
- `NEXTAUTH_URL`
- `GHL_WEBHOOK_ED25519_PUBLIC_KEY` y/o `GHL_WEBHOOK_RSA_PUBLIC_KEY` si no se usan los defaults hardcodeados

## Orden recomendado de remediacion

1. Crear o reconfigurar el proyecto Vercel web para que apunte a `apps/web` y ejecute `npm run build:web` o `npm run build --workspace=web`.
2. Configurar todas las variables de entorno en Production y Preview.
3. Provisionar Postgres con pgvector y ejecutar `npm run db:push --workspace=web` apuntando a produccion.
4. Alinear `POSTGRES_URL`/`DATABASE_URL` para que DB principal y lesson store usen el mismo Postgres.
5. Registrar todos los crons necesarios en `apps/web/vercel.json`.
6. Cambiar el procesamiento de webhooks a cola/cron retry confiable, no fire-and-forget.
7. Arreglar el script de lint para ESLint CLI.
8. Decidir si se mantiene Tailwind 4/Next 16 o se baja a Tailwind 3.4 segun la instruccion del proyecto.
