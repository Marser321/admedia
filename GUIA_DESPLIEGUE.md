# Guía de Despliegue en Vercel - Inteligencia CRM

El repositorio ha sido inicializado localmente, todos los archivos han sido "commiteados", y se ha configurado el repositorio remoto `https://github.com/Marser321/admedia.git`.

## 1. Subir el código a GitHub

Dado que ya configuré todo por ti, solo debes abrir tu terminal en la carpeta `app_inteligencia` y ejecutar este comando para empujar el código a tu cuenta de GitHub:

```bash
git push -u origin main
```
> **Nota:** Te pedirá tus credenciales de GitHub si no las tienes guardadas.

---

## 2. Configuración en Vercel

1. Entra a [Vercel](https://vercel.com) y selecciona **Add New Project**.
2. Importa el repositorio `admedia` desde tu cuenta de GitHub `Marser321`.
3. Vercel debería detectar automáticamente que es un proyecto **Next.js** o un monorepo (Turborepo/npm workspaces). 
   - **Root Directory:** Si te lo pide, configúralo como `apps/web` (o déjalo en la raíz si Vercel detecta los npm workspaces y el script `build`). Por defecto, puedes dejar que Vercel ejecute el comando `npm run build` en la raíz.
4. Antes de darle a "Deploy", abre la sección de **Environment Variables** y copia y pega las siguientes variables.

### Variables de Entorno Requeridas

Aquí tienes tus variables "en bandeja de plata". He generado claves seguras para `NEXTAUTH_SECRET` y `SECRETS_ENCRYPTION_KEY` por ti.

```env
# GoHighLevel (Core)
GHL_API_KEY=tu_api_key_de_ghl_aqui
GHL_LOCATION_ID=tu_location_id_de_ghl_aqui
GHL_BASE_URL=https://services.leadconnectorhq.com
GHL_API_VERSION=2021-07-28

# Gemini (Core) - Puedes poner múltiples separadas por coma
GEMINI_API_KEYS=tu_api_key_de_gemini_aqui

# Web App - Seguridad (¡Ya generadas!)
NEXTAUTH_SECRET=551a37f1f4b044406a71d4edbac278afdd61e15c41a12ae02c9f22fe3b7f38e4
SECRETS_ENCRYPTION_KEY=5047552c1627c07338e82bef5f6f4b89149c784f2642518cbd6535e1da861570

# NEXTAUTH_URL (Opcional en Vercel, pero recomendado si tienes dominio)
# NEXTAUTH_URL=https://tu-dominio-en-vercel.vercel.app

# GHL OAuth (Opcional para Clientes)
# GHL_CLIENT_ID=
# GHL_CLIENT_SECRET=
```

---

## 3. ⚠️ IMPORTANTE: Base de Datos SQLite en Vercel

Actualmente el proyecto está utilizando **SQLite** (`better-sqlite3`). Vercel utiliza un sistema de archivos *efímero* (Serverless Functions), lo que significa que **cualquier dato que se escriba en la base de datos se perderá en cada nueva petición o despliegue**.

Si tu aplicación requiere persistencia de datos reales (crear usuarios, guardar historiales, etc.), **deberás migrar a PostgreSQL** (por ejemplo usando Vercel Postgres o Supabase) y actualizar tu conexión en `apps/web/src/lib/db/index.ts` antes de ir a producción.

Si es solo para una demo visual y lectura, funcionará, pero cualquier cambio en la BD será temporal.

¡Mucho éxito con el despliegue!
