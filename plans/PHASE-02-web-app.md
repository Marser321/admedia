# PHASE 02 — Web app + auth multi-rol

> **Estado**: ✅ done  ·  **Predecesora**: Fase 1.  ·  **Sucesora**: Fase 3.

## Objetivo

Construir una web app Next.js que cualquier perfil pueda usar (interno o cliente), compartiendo el **mismo motor** (`@inteligencia/core`) que ya alimenta el bot de Telegram.

Auth multi-rol con aislamiento por `locationId` desde día uno (decisión `D-AUD`).

## Decisiones referenciadas

- `D-AUD` Audiencia mixta: internal + client.
- `D-UI` Web + Telegram comparten motor.
- `D-01` Stack TypeScript.
- `D-05` GSD.

## Resultado esperado

1. App `apps/web` Next.js 15 funcionando localmente (`npm run dev:web`).
2. Login dual:
   - **Internos**: email + password (NextAuth credentials provider o Google OAuth).
   - **Clientes**: GHL OAuth (sessionKey-based), autorizan acceso a su `locationId`.
3. Tres vistas mínimas:
   - `/` Chat con el agente (preview + confirm para acciones GHL).
   - `/cases` Historial de sesiones.
   - `/admin` Panel solo para internos (placeholder de cola de lecciones — se llena en Fase 3).
4. API route `/api/chat` que delega al runtime de `@inteligencia/core`.
5. Persistencia: SQLite en dev, Postgres en prod (Drizzle ORM o Prisma — decidir en T-1).
6. Schema mínimo: `users`, `sessions`, `messages`, `lessons_pending`, `lessons_approved`.

## Verificación E2E global

1. Internal loguea con Google → ve `/admin` y `/cases` con todas las sub-cuentas.
2. Cliente abre URL pública → click "Login con GHL" → autoriza su location → entra a `/` con chat scopeado a su `locationId`.
3. Cliente intenta acceder a un `caseId` de otra location → 403.
4. Internal opera desde la web una skill GHL real → mismo comportamiento que Telegram.
5. Mensaje en Telegram para el mismo `userId` aparece luego en `/cases` (mismo motor).

---

## Microtareas (esqueleto)

> Detalle final se redacta cuando Fase 1 cierre. Esta es la lista canónica con clasificación tentativa.

### Bloque A — Fundaciones (L3)

- **T-1 [L3]** Decidir y documentar el stack web (Next.js 15 + App Router, ORM, auth lib, vector store futuro). Salida: D-NN nuevas en `CONTEXT.md` + `apps/web/STACK.md`.
- **T-2 [L3]** Diseñar el modelo de aislamiento multi-tenant: cómo viaja `locationId` desde la cookie de sesión hasta cada llamada GHL. Anti-leak por defecto.
- **T-3 [L3]** Diseñar el bridge `apps/web ↔ @inteligencia/core`: si el runtime corre in-process en la API route o como servicio aparte. Salida: arquitectura documentada + decisión D-NN.
- **T-4 [L3]** Diseñar schema de DB: `users`, `sessions`, `messages`, `cases`, `lessons_pending`, `lessons_approved`. Migración inicial.

### Bloque B — Scaffold y auth (L2)

- **T-5 [L2]** Scaffold Next.js 15 en `apps/web/` (App Router, Tailwind, shadcn/ui, NextAuth/Auth.js).
- **T-6 [L2]** Implementar credentials provider para internos (email + password, hash bcrypt o argon2).
- **T-7 [L2]** Implementar GHL OAuth provider para clientes (validar sessionKey contra `https://services.leadconnectorhq.com/oauth/...`).
- **T-8 [L2]** Middleware de auth + RBAC: `requireRole("internal")`, `requireOwnership(locationId)`.
- **T-9 [L2]** Conectar Drizzle/Prisma + correr migración inicial.

### Bloque C — UI y endpoints (L2)

- **T-10 [L2]** API route `POST /api/chat` que invoca `runtime.process()` con el `SessionContext` derivado del usuario logueado.
- **T-11 [L2]** Componente `<Chat>` con shadcn — render de mensajes, preview de `pendingConfirmation`, botón confirmar/cancelar.
- **T-12 [L2]** Página `/cases` — lista de sesiones del usuario (filtros internal vs client).
- **T-13 [L2]** Página `/admin` — placeholder con secciones "Lecciones pendientes (Fase 3)", "Skills registradas", "Métricas".

### Bloque D — Plumbing y QA (L1)

- **T-14 [L1]** Migrar variables de entorno: `apps/web/.env.example` + extender `loadConfig()` del core con vars web.
- **T-15 [L1]** Setup ESLint + Prettier en `apps/web` siguiendo el mismo config que el resto del monorepo.
- **T-16 [L1]** Tests E2E mínimos con Playwright: login, enviar mensaje, ver historial.
- **T-17 [L1]** Documentar deploy local y de producción (Vercel + Postgres) en `apps/web/README.md`.
- **T-18 [L1]** Actualizar `AGENTS.md` raíz, `plans/README.md` y `PLAN.md` al cerrar la fase.

---

## Riesgos conocidos

- **GHL OAuth flow**: la documentación pública es inestable. Mitigación: T-7 incluye fallback a "session key paste manual" mientras el flujo OAuth real se valida.
- **Runtime dual (web + Telegram)**: dos procesos pueden divergir en estado de sesión. Mitigación: estado se persiste en DB; in-memory queda solo como cache.
- **Multi-tenant leak**: el riesgo más grave de la fase. Mitigación: tests de aislamiento explícitos en T-16; revisión L3 obligatoria de cualquier query SQL que toque `locationId`.

---

*Este archivo se completa con detalles L1/L2/L3 al cerrar Fase 1. No iniciar tareas hasta entonces.*
