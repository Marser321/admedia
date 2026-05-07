# Inteligencia GHL — Web App

Esta es la interfaz web para el agente de inteligencia de AD Media Solution.

## Stack
- **Framework**: Next.js 15 (App Router)
- **Estilo**: Tailwind CSS + shadcn/ui
- **Auth**: Auth.js (NextAuth) v5
- **DB**: Drizzle ORM + SQLite (local) / Postgres (prod)
- **Motor**: `@inteligencia/core`

## Setup Local

1. Copia el `.env.example` a `.env`:
   ```bash
   cp .env.example .env
   ```
2. Instala dependencias (desde el root):
   ```bash
   npm install
   ```
3. Ejecuta las migraciones de DB:
   ```bash
   npm run db:push
   ```
4. Seed del usuario administrador interno:
   ```bash
   npx tsx scripts/seed-admin.ts
   ```
5. Inicia el servidor de desarrollo:
   ```bash
   npm run dev:web
   ```

## Usuarios de prueba (Seed)
- **Admin**: `admin@admedia.com` / `admin_password_123`

## Estructura
- `src/auth.ts`: Configuración de autenticación (Internos + GHL OAuth).
- `src/middleware.ts`: Middleware de protección de rutas y RBAC.
- `src/app/api/chat`: Endpoint que conecta la web con el motor de IA.
- `src/lib/db`: Configuración y schema de Drizzle.
