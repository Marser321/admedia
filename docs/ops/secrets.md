# Guía de Secretos y Variables de Entorno

Este documento centraliza todas las variables de entorno necesarias para la operación de la App de Inteligencia, el adaptador de Telegram y los flujos de CI/CD (Smoke Tests / Audit).

## 🔑 IA y Core (Gemini)

| Variable | Descripción | Ejemplo / Formato |
|---|---|---|
| `GEMINI_API_KEYS` | Lista de claves de API para Google Gemini (soporta rotación). | `key1,key2,key3` |
| `GEMINI_API_KEY` | Clave única (fallback si no se usa la lista). | `AIza...` |
| `AGENT_ASSETS_DIR` | Ruta absoluta al directorio de assets del agente (SOUL.md, etc). | `/path/to/assets/agent` |

## 💼 GoHighLevel (CRM)

| Variable | Descripción | Requerido en |
|---|---|---|
| `GHL_API_KEY` | API Key principal de la agencia o subcuenta (Personal Access Token). | Core, Telegram, Web |
| `GHL_LOCATION_ID` | ID de la locación por defecto para operaciones globales. | Core, Telegram, Web |
| `GHL_BASE_URL` | URL base de la API de GHL. Default: `https://services.leadconnectorhq.com` | Opcional |
| `GHL_API_VERSION` | Versión de la API de GHL. Default: `2021-07-28` | Opcional |
| `GHL_CLIENT_ID` | Client ID de la App en GHL Marketplace (para OAuth). | Web (Settings) |
| `GHL_CLIENT_SECRET` | Client Secret de la App en GHL Marketplace. | Web (Settings) |

## 🌐 Web App (Next.js)

| Variable | Descripción | Nota |
|---|---|---|
| `DATABASE_URL` | URL de conexión a la base de datos (Postgres/SQLite). | Requerido |
| `SQLITE_PATH` | Ruta al archivo `.db` si se usa SQLite localmente. | Alternativa a DB_URL |
| `NEXTAUTH_SECRET` | Secreto para firmar las sesiones de NextAuth. | Generar con `openssl rand -base64 32` |
| `NEXTAUTH_URL` | URL pública de la aplicación web. | `https://tu-app.com` |
| `SECRETS_ENCRYPTION_KEY` | Clave para cifrar las API Keys de clientes en la base de datos. | **Crítico para D-08** |
| `CRON_SECRET` | Token de portador para autorizar endpoints `/api/cron/*`. | Bearer token |

## 🛡️ Seguridad y Webhooks

| Variable | Descripción |
|---|---|---|
| `GHL_WEBHOOK_ED25519_PUBLIC_KEY` | Clave pública Ed25519 para verificar firmas de GHL (v2). |
| `GHL_WEBHOOK_RSA_PUBLIC_KEY` | Clave pública RSA para verificar firmas de GHL (Legacy). |

## 🤖 Adaptador de Telegram

| Variable | Descripción |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Token del bot generado por @BotFather. |
| `ADMIN_CHAT_ID` | ID del chat de Telegram que recibirá alertas y briefings. |
| `WEBHOOK_PORT` | Puerto para recibir webhooks de GHL en el adaptador. |

## 📊 Almacenamiento y RAG (Learning Loop)

| Variable | Descripción | Valores |
|---|---|---|
| `LESSON_STORE` | Driver para el almacenamiento de lecciones. | `fts` (default), `pgvector` |
| `POSTGRES_URL` | Requerido si `LESSON_STORE=pgvector`. | `postgres://...` |

## 🏗️ Operaciones y CI (GitHub Secrets)

Estas variables deben configurarse como **Actions Secrets** en GitHub:

- `GHL_API_KEY`: Para el Smoke Test diario.
- `GHL_LOCATION_ID`: Para el Smoke Test diario.
- `SLACK_WEBHOOK`: Para notificaciones de fallo en `smoke.yml` y `audit.yml`.

---

### Verificación Local

Para validar que tu entorno está correctamente configurado:

```bash
cd app_inteligencia
npm run typecheck
npm run test --workspace=web -- health
```

El endpoint `/api/ready` devolverá 503 si faltan las integraciones críticas (`GEMINI`, `GHL`).
