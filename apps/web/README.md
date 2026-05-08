# Inteligencia CRM - Web App

Interfaz web Next.js para el agente de inteligencia de AD Media Solution.

## Stack

- Framework: Next.js 16 App Router
- Estilo: Tailwind CSS 3.4 + shadcn/ui
- Auth objetivo: InsForge Auth via `AUTH_BACKEND=insforge`
- Datos objetivo: InsForge BaaS via `src/lib/insforge` y `src/lib/data`
- Auth/datos actuales: NextAuth + Drizzle durante la transicion
- Motor: `@inteligencia/core`

## Setup local

1. Copiar variables:
   ```bash
   cp apps/web/.env.example apps/web/.env
   ```
2. Instalar dependencias desde el root:
   ```bash
   npm install
   ```
3. Mientras dure la transicion Drizzle:
   ```bash
   npm run db:push --workspace=web
   npm run db:seed --workspace=web
   ```
4. Iniciar desarrollo:
   ```bash
   npm run dev:web
   ```

## Produccion

El proyecto Vercel de la web debe usar `apps/web` como Root Directory para detectar Next.js, pero ejecutar instalacion y build desde el root del monorepo:

```bash
cd ../.. && npm install
cd ../.. && npm run build:web
```

El pipeline productivo usa `.github/workflows/vercel-prebuilt.yml`, `vercel@51.6.1` y despliegue `--prebuilt` despues de lint, typecheck, tests, validacion visual y smoke checks.

La documentacion InsForge debe consultarse via MCP antes de editar integraciones InsForge. Mantener `AUTH_BACKEND=nextauth` hasta completar login UI y reemplazar las rutas restantes.
