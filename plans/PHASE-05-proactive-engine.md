# PHASE 05 — Arsenal Completo y Motor Proactivo

> **Estado**: 🟢 active  ·  **Predecesora**: Fase 4.  ·  **Sucesora**: Fase 6 (SaaS y Marketplace).

## Objetivo

Transformar el sistema reactivo en un motor proactivo ("Ouroboros" real). Esto incluye portar el 100% de las funciones legacy de OPENGRAVITY que aún faltan, implementar recepción de webhooks de GHL, y establecer trabajos programados (crons) para generar briefings diarios y alertas proactivas basadas en eventos en la sub-cuenta.

## Microtareas

### Bloque A: Preparación y Auditoría

#### [L1] T-5A.1: Auditoría de OPENGRAVITY
- **File**: `docs/legacy_audit_fase5.md`
- **Descripción**: Mapear todas las funciones legacy (`gravity-server.js`) no migradas y su equivalente necesario en el nuevo sistema.
- **Verification**: Documento creado con tabla de funciones, estado y endpoint API GHL a utilizar.

### Bloque B: Migración de Arsenal GHL

#### [L2] T-5B.1: Skills de Mensajería y Tareas
- **Files**: `packages/core/src/skills/ghl/messaging.ts`, `packages/core/src/skills/ghl/tasks.ts`
- **Descripción**: Implementar `sendMessage`, `sendSplitMessage`, `createTask`, `updateTask`, `deleteTask`, `getContactTasks`.
- **Verification**: Tests pasando, skills registradas.

#### [L2] T-5B.2: Skills de Finanzas y Marketing
- **Files**: `packages/core/src/skills/ghl/invoices.ts`, `packages/core/src/skills/ghl/social.ts`, `packages/core/src/skills/ghl/funnels.ts`
- **Descripción**: Implementar CRUD de invoices, social posts, y lectura de funnels/campaigns/links/products.
- **Verification**: Tests pasando, skills registradas.

#### [L2] T-5B.3: Skills de Interacción y Usuarios
- **Files**: `packages/core/src/skills/ghl/users.ts`, `packages/core/src/skills/ghl/reviews.ts`, `packages/core/src/skills/ghl/notes.ts`
- **Descripción**: Implementar `getUsers`, `assignLead`, `getReviews`, `sendReviewRequest`, `createNote`.
- **Verification**: Tests pasando, skills registradas.

### Bloque C: Motor Proactivo

#### [L2] T-5C.1: Endpoint Webhooks GHL
- **Files**: `apps/web/src/app/api/webhooks/ghl/route.ts`
- **Descripción**: Endpoint para recibir eventos de GHL (Contact Created, Opportunity Status Changed). Debe encolar o procesar inmediatamente usando el Agent Runtime para generar respuestas o alertas proactivas.
- **Verification**: Retorna 200 rápido, procesa en background (o via `waitUntil`). Aislamiento validado por payload `locationId`.

#### [L3] T-5C.2: Proactive Agent y Daily Briefings
- **Files**: `packages/core/src/agent/proactive.ts`, `apps/web/src/app/api/cron/daily-briefing/route.ts`
- **Descripción**: Recrear `sendDailyBriefing` y `generateAlert`. El cron invocará la API para iterar sobre las locations activas y generar un resumen del día si hay información relevante, insertándolo en el historial y notificando.
- **Verification**: Cron ejecutable vía HTTP GET protegido (Vercel Cron security). Mensajes insertados en DB.

### Bloque D: Integración y Cierre

#### [L2] T-5D.1: Actualizar UI Conversacional
- **Files**: `apps/web/src/components/chat/chat-interface.tsx`
- **Descripción**: Permitir que el chat muestre mensajes proactivos (donde el rol sea `assistant` pero no haya un mensaje `user` inmediatamente anterior) de forma clara.
- **Verification**: UI soporta mensajes generados asíncronamente por webhooks/cron.
