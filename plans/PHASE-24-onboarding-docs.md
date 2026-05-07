# PHASE 24 — Onboarding Docs Sprint

> **Estado**: ✅ closed (Documentación completa para humanos y LLMs)
> **Predecesoras**: ninguna estricta (puede correr en paralelo)
> **Owner sugerido**: L1 — redacción mecánica desde código existente
> **Decisiones referenciadas**: D-AUD (audiencia mixta), AGENTS.md §1

---

## 🎯 Contexto

Hoy hay docs internos (AGENTS.md, CONTEXT.md, plans/) pero falta:
- README raíz para humanos no técnicos
- Guía de deployment
- Modelo de seguridad documentado
- Cómo contribuir / agregar una skill

Sin estos, escalar el equipo es lento. Esta fase es **redacción pura** (zero código), 100% delegable a L1.

---

## 📋 Microtareas

### T-24.1 [L1] — README.md raíz

**Archivo a crear/reescribir**: `app_inteligencia/README.md` (raíz del monorepo)

**Estructura obligatoria**:

```md
# Inteligencia GHL — Plataforma externa para GoHighLevel

[badges: ci passing, license, version]

## ¿Qué es?
1 párrafo. Audiencia mixta. Lo que hace por el cliente y por AD Media.

## Demo
GIF/video corto del flujo (placeholder OK si no hay capturas).

## Quickstart (local)
\`\`\`bash
git clone <repo>
cd app_inteligencia
npm install
cp apps/web/.env.example apps/web/.env
# Editar .env con tus keys (Gemini + GHL)
npm run db:push --workspace=web
npm run db:seed --workspace=web
npm run dev --workspace=web
# → http://localhost:3000
\`\`\`

## Arquitectura (diagrama ASCII)
[copiar el diagrama de PHASE-19 simplificado]

## Stack
- Frontend: Next.js 16 + Tailwind + shadcn
- Backend: Next.js API routes + Drizzle ORM
- DB: SQLite (dev) / Postgres + pgvector (prod)
- IA: Gemini 2.5 Flash con function calling
- Telegram: bot adapter en `packages/telegram-adapter`

## Estructura del repo
[árbol de directorios — copiar de AGENTS.md raíz]

## Cómo trabajar acá
- Si sos humano: leé `AGENTS.md` raíz.
- Si sos LLM: leé `AGENTS.md` raíz primero, después `app_inteligencia/AGENTS.md`.
- Si vas a contribuir código: leé `CONTRIBUTING.md`.
- Si vas a deployar: leé `DEPLOYMENT.md`.

## Estado del proyecto
Tabla con fases — copiar de plans/README.md.

## Licencia
[Mario decide]
```

**Acceptance**:
- README < 200 líneas.
- Quickstart copy-pasteable y funcional.
- Sin información obsoleta (regenerar si cambia el árbol).

---

### T-24.2 [L1] — DEPLOYMENT.md

**Archivo a crear**: `app_inteligencia/DEPLOYMENT.md`

**Cubrir**:
- **Vercel** (web app):
  - Variables de entorno requeridas (lista de `apps/web/.env.example` con explicación)
  - Configurar Postgres (Vercel Postgres / Neon / Supabase) con extensión pgvector
  - Variables de Cron (`CRON_SECRET`)
  - Domain custom + cert SSL
- **Railway / Fly** (telegram-adapter):
  - Worker process config
  - Secrets management
- **Postgres setup**:
  - Crear extensión `vector`
  - Aplicar schema (correr `db:push` apuntando a Postgres URL)
  - Migración de tokens encriptados (T-23.2)
- **Post-deploy checks**:
  - `curl /api/health` debe devolver 200
  - Login con seed user funciona
  - Smoke test contra GHL sandbox
- **Rollback**:
  - Vercel deployment rollback (1 click)
  - DB rollback con `prompt_version` (PHASE-21)

**Acceptance**:
- Mario puede deployar siguiendo el doc sin asistencia.
- Cada paso tiene comando exacto + output esperado.

---

### T-24.3 [L1] — SECURITY.md

**Archivo a crear**: `app_inteligencia/SECURITY.md`

**Cubrir**:
- **Threat model** (1 página):
  - Atacante 1: cliente A intenta acceder a datos de cliente B
  - Atacante 2: token GHL leakeado
  - Atacante 3: prompt injection desde mensaje del usuario
  - Atacante 4: dependencia compromisa (supply chain)
- **Mitigaciones** (referencia a código):
  - Multi-tenant isolation: `auth-guard.ts` + tests `__tests__/multi-tenant/`
  - Token encryption: `lib/crypto.ts` + AES-256-GCM
  - Prompt injection: skills validan input con zod estricto
  - Dependabot + `npm audit` weekly
- **Cómo reportar vulnerabilidad**:
  - Email a security@admedia... (Mario define)
  - PGP key (opcional)
  - SLA de respuesta (24-72h)
- **Scopes GHL**: tabla con cada scope y qué skills lo requieren
- **Datos almacenados**:
  - PII guardada: email, nombre, locationId
  - PII NO guardada: contactos GHL del cliente (siempre se leen on-demand)
  - Tokens: encriptados at rest
- **Compliance**:
  - GDPR readiness (delete user → cascade)
  - Data retention: action_logs > 90 días → archivar

**Acceptance**:
- 1-2 páginas, accesible para auditor externo.
- Cada mitigación con link al archivo de código.

---

### T-24.4 [L1] — CONTRIBUTING.md

**Archivo a crear**: `app_inteligencia/CONTRIBUTING.md`

**Cubrir**:
- **Setup local** (referencia a README quickstart)
- **Cómo agregar una skill nueva**:
  1. Copiar `packages/core/src/skills/ghl/_template.ts`
  2. Editar nombre, schema, description, execute
  3. Registrar en `packages/core/src/skills/index.ts`
  4. Agregar test en `__tests__/<nombre>.test.ts`
  5. Update `docs/skills_migration_status.md`
  6. PR con label "skill"
- **Cómo agregar un snapshot**:
  1. Crear YAML en `packages/core/src/skills/snapshots/catalog/<rubro>.yaml`
  2. Validar con `npm run validate:visual` y typecheck
  3. Probar deploy contra sandbox GHL
- **Cómo agregar una API route**:
  1. Crear `apps/web/src/app/api/<resource>/route.ts`
  2. Usar `getAuthedSession()` de `@/lib/auth-guard`
  3. Validar locationId con `validateLocationOwnership` si toca recursos por tenant
  4. Test multi-tenant en `apps/web/__tests__/multi-tenant/`
- **Style guide**:
  - 0 `any`, 0 `@ts-ignore`
  - Componentes < 200 líneas
  - Strings de usuario en español; logs internos en inglés OK
  - Commits convencional commits opcional
- **PR template** (también `.github/pull_request_template.md`):
  ```md
  ## Qué hace este PR
  ## Tests agregados
  ## Decisiones referenciadas (D-NN)
  ## Checklist
  - [ ] Typecheck verde
  - [ ] Tests verdes
  - [ ] Doc actualizado si aplica
  ```

**Acceptance**:
- Doc claro que un dev nuevo lo lee y puede contribuir su 1ra skill en < 1 hora.

---

### T-24.5 [L1] — `.github/pull_request_template.md` + `ISSUE_TEMPLATE/`

**Archivos**:
- `.github/pull_request_template.md` (PR checklist desde T-24.4)
- `.github/ISSUE_TEMPLATE/bug_report.md`
- `.github/ISSUE_TEMPLATE/feature_request.md`
- `.github/ISSUE_TEMPLATE/skill_proposal.md` (link a PHASE-20)

**Acceptance**: cuando creás un PR/issue desde GitHub UI, el template aparece pre-rellenado.

---

### T-24.6 [L1] — Architecture Decision Records (ADR) directorio

**Estructura**: `app_inteligencia/docs/adr/`
- `0001-D-01-stack-nodejs.md`
- `0002-D-02-mcp-config-source-of-capabilities.md`
- ... (uno por cada D-NN de CONTEXT.md)

Cada ADR formato estándar (Michael Nygard):
```md
# D-NN — Título

## Status
Accepted | Superseded by D-XX

## Context
Por qué necesitábamos decidir esto.

## Decision
Lo que decidimos.

## Consequences
- Positiva
- Negativa
- Neutral

## Referencias
- CONTEXT.md
- PR #XX
```

**Acceptance**:
- 1 ADR por cada decisión D-NN ya tomada.
- ADRs en orden cronológico.
- README de la carpeta explicando el formato + cuando crear ADR nuevo.

---

## 📦 Definition of Done

- [ ] README.md root con quickstart funcional
- [ ] DEPLOYMENT.md cubre Vercel + Railway + Postgres + rollback
- [ ] SECURITY.md con threat model + mitigations + reporting
- [ ] CONTRIBUTING.md con guías para skills/snapshots/API routes
- [ ] `.github/` templates (PR + 3 issue types)
- [ ] ADRs por cada D-NN existente
- [ ] Onboarding test: una persona nueva lo lee y puede correr `npm run dev` en < 30 min
