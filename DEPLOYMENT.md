# Guía de Despliegue — Inteligencia GHL

Esta guía detalla los pasos para llevar la plataforma a producción.

## 1. Requisitos Previos
- Cuenta en **Vercel** (para la web app).
- Base de datos **Postgres** (Vercel Postgres, Neon o Supabase) con extensión `pgvector`.
- Proyecto en **Google AI Studio** (Gemini API Key).
- App en **GoHighLevel Marketplace** (Client ID/Secret) para OAuth real.

## 2. Variables de Entorno (Vercel)

| Variable | Descripción | Ejemplo |
|---|---|---|
| `DATABASE_URL` | URL de conexión a Postgres | `postgres://user:pass@host...` |
| `GEMINI_API_KEYS` | Una o más llaves separadas por coma | `key1,key2` |
| `NEXTAUTH_SECRET` | Llave para firmar sesiones | `openssl rand -hex 32` |
| `SECRETS_ENCRYPTION_KEY` | Llave para encriptar tokens GHL | `openssl rand -hex 32` |
| `GHL_CLIENT_ID` | Marketplace App ID | `...` |
| `GHL_CLIENT_SECRET` | Marketplace App Secret | `...` |
| `CRON_SECRET` | Secreto para proteger endpoints de cron | `...` |

## 3. Configuración de Base de Datos

1. **Habilitar Vector**:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
2. **Empujar Schema**:
   Desde local, apuntando a la URL de producción:
   ```bash
   export DATABASE_URL="url-de-prod"
   npm run db:push --workspace=web
   ```

## 4. Despliegue en Vercel

1. Conecta el repositorio a Vercel.
2. Configura el **Root Directory** como `apps/web` (o usa el monorepo detection).
3. Configura las variables de entorno.
4. **Crons**: La plataforma usa el archivo `vercel.json` incluido para automatizar el aprendizaje semanal.

## 5. Migración de Seguridad
Si estás migrando una base de datos existente con tokens en texto plano, ejecuta:
```bash
npx tsx scripts/migrate-encrypt-tokens.ts
```

## 6. Verificación Post-Deploy
- Accede a `https://tu-app.com/api/health`. Debe devolver `status: "ok"`.
- Realiza un "Login con GoHighLevel" para validar el flujo OAuth real.
- Verifica en el Dashboard Admin que los crons aparecen como registrados.

## 7. Rollback
- **Código**: Vercel permite revertir al deployment anterior con un solo click.
- **Cerebro de la IA**: Usa el panel `/admin/learning-pipeline` para revertir una versión de `SOUL.md` si el agente se comporta de forma inesperada tras una actualización.
