# BACKLOG — Microtareas pendientes priorizadas

> **Nota 2026-05-06**: backlog amplio/historico. El foco activo de pulido vive en `PULIDO-BACKLOG-2026-05-06.md` hasta completar la reconciliacion documental T-PUL-09.

> **Generado**: 2026-05-05 (Opus session)
> **Última auditoría**: 2026-05-05
> **Propósito**: índice único para que cualquier modelo (humano, Haiku, Sonnet, Opus) pueda **agarrar la próxima tarea** sin tener que leer todo el código del proyecto.

---

## 🚦 Cómo usar este backlog

1. **Leé tu nivel** (L1/L2/L3) según `CONVENTIONS.md §1`.
2. **Buscá tareas con tu nivel y `status: "todo"`** ordenadas por prioridad.
3. **Verificá `dependencias`** — si están en `pending`, agarrá otra.
4. **Tomá la tarea** marcando aquí `status: "in_progress"` con tu modelo y fecha.
5. **Al terminar**: marcá `status: "done"`, agregá fecha de cierre y cita commit/PR si hubo.
6. **Si te bloqueás**: marcá `status: "blocked"` con razón y devolvela al pool.

> Las microtareas en detalle viven en cada `PHASE-NN-*.md`. Este archivo es solo el índice operativo.

---

## 🚀 PRIORIDAD MAX — Lanzamiento interno (PHASE-33)

> Decidido 2026-05-08: la app es **herramienta interna**, no producto público. Solo hay que cerrar 4 microtareas (~6h) para que el equipo pueda usarla.

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-33.1 | 33 | L1 | todo | — | ninguna | 30-60 min | Selector de cliente activo en sidebar (switch rápido). |
| T-33.2 | 33 | L2 | todo | — | ninguna | 1-2h | Diff pre-deploy visible automático en modal. |
| T-33.3 | 33 | L1 | todo | — | ninguna | 45 min | Toast de errores en chat (sonner). |
| T-33.4 | 33 | L2 | todo | — | ninguna | 1-2h | Dashboard `/admin/deployments` con tabla auditable. |
| T-33.5 | 33 | humano | todo | Mario | T-33.1 a T-33.4 | 30 min | Smoke playbook 10/10 + comunicación al equipo. |

**Total**: ~6 horas. Camino: T-33.1 + T-33.3 (paralelo) → T-33.2 → T-33.4 → T-33.5.

---

## 🔥 Prioridad CRÍTICA (bloquean producción)

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-16.2 | 16 | L2 | done | — | ninguna | 2026-05-05 | **Multi-tenant isolation tests** (D-08). |
| T-17.1 | 17 | L1+humano | done | — | ninguna | 2026-05-05 | Playbook chat E2E. |
| T-17.5 | 17 | L1 | done | — | ninguna | 2026-05-05 | Validar build de producción. |
| T-17.3 | 17 | L1+humano | done | — | ninguna | 2026-05-05 | Validar telegram-adapter. |

---

## 🟢 Prioridad ALTA (mejoran calidad / reducen riesgo)

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-16.1 | 16 | L2 | done | — | ninguna | 2026-05-05 | E2E test del AgentRuntime. |
| T-16.3 | 16 | L1 | done | — | ninguna | 2026-05-05 | Tests para skills nuevas. |
| T-16.6 | 16 | L1 | todo | — | ninguna | 1h | Smoke tests de API (algunos faltan). |
| T-17.4 | 17 | L1 | done | — | ninguna | 2026-05-05 | Smoke navigation. |
| T-17.6 | 17 | L1 | done | — | ninguna | 2026-05-05 | Auditoría de logs. |
| T-16.5 | 16 | L2 | done | — | ninguna | 2026-05-05 | Lesson extraction benchmark. |
| T-17.2 | 17 | L1+humano | done | — | ninguna | 2026-05-05 | Playbook snapshot evolution. |

---

## 🟡 Prioridad MEDIA (Uroboros V2 — diferenciador del producto)

> Estas son las que el sistema "se mejora a sí mismo". Implementarlas en orden estricto.

### Fase 19 — Auto-Lesson Loop

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-19.5 | 19 | L1 | todo | — | ninguna | 30 min | Migración Drizzle: agregar `closedAt`, `closeReason`, `lessonExtractedAt` a `conversation` + tabla `auto_lesson_metric`. |
| T-19.6 | 19 | L1 | todo | — | ninguna | 30 min | Helper `makeGeminiGenerator()` reutilizable. |
| T-19.1 | 19 | L2 | todo | — | T-19.5, T-19.6 | 2h | Heurística `detectClose()` con 6 fixtures de test. |
| T-19.2 | 19 | L2 | todo | — | T-19.1 | 2.5h | Cron `/api/cron/auto-lesson` que dispara extract automático. |
| T-19.3 | 19 | L2 | todo | — | T-19.2 | 2h | UI `/brain` con sección "Auto-extraídas" + badges + feedback. |
| T-19.4 | 19 | L2 | todo | — | T-19.3 | 1.5h | Métricas de precisión por close reason en `/admin/health`. |

### Fase 20 — Skill Gap Detection

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-20.2 | 20 | L1 | todo | — | ninguna | 30 min | Schema DB `skill_suggestion`. |
| T-20.1 | 20 | L3 | todo | — | T-20.2 | 2h | Skill `propose_new_skill` + hook en handler chat. |
| T-20.6 | 20 | L1 | todo | — | T-20.4 | 1.5h | Tests del scaffolder (5 fixtures). |
| T-20.4 | 20 | L2 | todo | — | T-20.2 | 3h | Scaffolder TS que genera código de skill nueva con zod schema inferido. |
| T-20.3 | 20 | L2 | todo | — | T-20.2 | 3h | Detector pattern-based + cron weekly. |
| T-20.5 | 20 | L2 | todo | — | T-20.4, T-20.3 | 2.5h | UI `/admin/skill-gaps` review + scaffold + approve/reject. |

### Fase 21 — Continuous Learning Pipeline

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-21.1 | 21 | L1 | todo | — | ninguna | 45 min | Schema DB: `prompt_version`, `learning_proposal`, `skill_usage_metric`. |
| T-21.6 | 21 | L1/L2 | todo | — | T-21.1 | 1h | Reformulation detector (regex puro, V1). |
| T-21.2 | 21 | L2 | todo | — | T-21.1, T-21.6 | 3h | Collector cron weekly (skill usage + reformulations + error clusters). |
| T-21.3 | 21 | L3 | todo | — | T-21.2 | 4h | Proposer con Gemini que sugiere edits a SOUL.md / GLOBAL_RULES.md. |
| T-21.5 | 21 | L2 | todo | — | T-21.1 | 2.5h | Applier de diffs con backup + cache invalidation. |
| T-21.4 | 21 | L2 | todo | — | T-21.5 | 3h | UI `/admin/learning-pipeline` con review + diff viewer + rollback. |

---

## 🔵 Prioridad BAJA (futuro — escalado)

### Fase 18 — Advanced Features & Scaling

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-18.1 | 18 | L3 | done | — | ninguna | 2026-05-05 | Streaming SSE para chat. |
| T-18.2 | 18 | L2 | done | — | ninguna | 2026-05-05 | Importación de snapshots vía URL. |
| T-18.3 | 18 | L2 | done | — | ninguna | 2026-05-05 | Logger estructurado (Pino). |
| T-18.4 | 18 | L3 | done | — | ninguna | 2026-05-05 | Multi-agente avanzado. |

---

## 🚀 Prioridad ALTA / Producción (PHASE-22, 23, 24)

> **Bloqueantes para clientes externos.** Empujarlas en paralelo con Uroboros V2.

### Fase 22 — Operational Hardening

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-22.1 | 22 | L1 | todo | — | ninguna | 30 min | CI workflow básico (typecheck + tests + validate:visual). |
| T-22.2 | 22 | L1 | todo | — | T-22.1 | 30 min | Workflow smoke daily con notificación Slack. |
| T-22.3 | 22 | L1 | todo | — | ninguna | 30 min | Endpoint `/api/health` para uptime monitoring. |
| T-22.4 | 22 | L1 | todo | — | T-22.3 | 30 min | Doc `docs/ops/uptime-monitoring.md` con UptimeRobot/BetterStack setup. |
| T-22.5 | 22 | L1 | todo | — | ninguna | 1h | Script `scripts/backup-sqlite.ts` con rolling 30-day window. |
| T-22.6 | 22 | L2 | todo | — | T-22.3 | 1.5h | `vercel.json` con crons + deployment guide. |
| T-22.7 | 22 | L2 | todo | — | ninguna | 1h | Dependabot + workflow `audit.yml` semanal. |

### Fase 23 — Security Hardening (BLOQUEANTE para clientes externos)

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-23.1 | 23 | L2 | todo | — | ninguna | 1.5h | `lib/crypto.ts` con AES-256-GCM + tests roundtrip. |
| T-23.2 | 23 | L2 | todo | — | T-23.1 | 1.5h | Migración: encriptar tokens existentes en DB. |
| T-23.3 | 23 | L3 | todo | — | T-23.1 | 4h | OAuth real GHL (provider completo + callback). |
| T-23.4 | 23 | L2 | todo | — | T-23.3 | 2h | Refresh token rotation + helper `getValidGhlAccessToken`. |
| T-23.5 | 23 | L2 | todo | — | ninguna | 1.5h | Scope validation en `executeSkill` runtime. |
| T-23.6 | 23 | L1 | todo | — | ninguna | 2h | Audit log `security_event` + UI `/admin/security`. |

### Fase 24 — Onboarding Docs Sprint (100% L1, redacción pura)

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-24.1 | 24 | L1 | todo | — | ninguna | 1h | README.md raíz con quickstart + arquitectura + stack. |
| T-24.2 | 24 | L1 | todo | — | ninguna | 1.5h | DEPLOYMENT.md (Vercel + Postgres + Railway + rollback). |
| T-24.3 | 24 | L1 | todo | — | ninguna | 1h | SECURITY.md (threat model + mitigations + reporting). |
| T-24.4 | 24 | L1 | todo | — | ninguna | 1.5h | CONTRIBUTING.md (cómo agregar skill/snapshot/route). |
| T-24.5 | 24 | L1 | todo | — | ninguna | 30 min | `.github/` templates (PR + 3 issue types). |
| T-24.6 | 24 | L1 | todo | — | ninguna | 2h | ADR directory (1 archivo por D-NN existente). |

### Fase 25 — Performance & Observability

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-25.1 | 25 | L2 | todo | — | ninguna | 2.5h | Logger Pino + redact secrets + reemplazar console.log en hot paths. |
| T-25.2 | 25 | L2 | todo | — | T-25.1 | 1.5h | Request ID propagation (header + logger context). |
| T-25.3 | 25 | L2 | todo | — | T-25.1 | 2h | Tabla `request_metric` + recordMetric helper + UI `/admin/metrics`. |
| T-25.4 | 25 | L2 | todo | — | ninguna | 2h | LRU cache layer + invalidation hooks. |
| T-25.5 | 25 | L1 | todo | — | T-25.1 | 1h | Sentry integration con PII redaction. |
| T-25.6 | 25 | L1 | todo | — | T-25.1 | 30 min | Cleanup final de console.log residuales. |

### Fase 26 — Webhooks Inbound de GHL (real-time event reactions)

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-26.2 | 26 | L1 | todo | — | ninguna | 30 min | Schema DB `webhook_event`. |
| T-26.1 | 26 | L2 | todo | — | T-26.2 | 1.5h | Receiver con verificación HMAC-SHA256 + ack rápido. |
| T-26.3 | 26 | L2 | todo | — | T-26.1 | 2h | Dispatcher por event type extensible. |
| T-26.4 | 26 | L2 | todo | — | T-26.3 | 3h | 3 handlers iniciales: ContactCreate, OpportunityStatusUpdate, AppointmentCreate. |
| T-26.5 | 26 | L1 | todo | — | T-26.3 | 1h | Cron retry queue con backoff. |
| T-26.6 | 26 | L2 | todo | — | T-26.3 | 2h | UI `/admin/webhooks` timeline + reintento manual. |

### Fase 27 — i18n + Dark Mode + Accessibility

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-27.1 | 27 | L2 | todo | — | ninguna | 2.5h | i18n con next-intl + extracción de strings + `messages/es.json`. |
| T-27.2 | 27 | L1 | todo | — | T-27.1 | 1h | Traducción a inglés `messages/en.json`. |
| T-27.3 | 27 | L2 | todo | — | ninguna | 2h | Dark mode toggle con next-themes + audit de colores. |
| T-27.4 | 27 | L1 | todo | — | ninguna | 1.5h | ARIA labels + keyboard nav + axe-core en dev. |
| T-27.5 | 27 | L1 | todo | — | T-27.3 | 1h | Contrast audit con Lighthouse. |
| T-27.6 | 27 | L2 | todo | — | T-27.4 | 30 min | Focus styles consistentes en globals.css. |

### Fase 29 — Technical Debt Resolution (post-audit Opus)

> 🟢 **ACTIVA** — resuelve la deuda técnica oculta de PHASE-19 a PHASE-25.
> Renombrada de PHASE-28 (conflicto con Codex's analytics dashboard).

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| T-29.12 | 29 | L1 | todo | — | ninguna | 15 min | Validar pino+pino-pretty en deps. **Empezar primero**. |
| T-29.1 | 29 | L1 | todo | — | T-29.12 | 1h | Cleanup ~30 console.X residuales no críticos. |
| T-29.10 | 29 | L1 | todo | — | ninguna | 1h | Resolver 3 TODOs en scaffolder.ts. |
| T-29.2 | 29 | L1 | todo | — | ninguna | 1.5h | Eliminar ~25 `any` no críticos. |
| T-29.11 | 29 | L2 | todo | — | ninguna | 2h | Tests E2E de close-detector con 6 fixtures. |
| T-29.3 | 29 | L2 | todo | — | ninguna | 2h | Middleware que popula `request_metric` automáticamente. |
| T-29.4 | 29 | L2 | todo | — | T-29.3 | 3h | UI `/admin/metrics` (p50/p95/p99 + gráfico throughput). |
| T-29.6 | 29 | L2 | todo | — | ninguna | 2.5h | UI `/admin/skill-gaps` visual (hoy JSON raw). |
| T-29.7 | 29 | L2 | todo | — | ninguna | 2h | `/brain` sección auto-extraídas + feedback. |
| T-29.5 | 29 | L2 | todo | — | ninguna | 3h | UI `/admin/learning-pipeline` (review + diff + rollback). |
| T-29.8 | 29 | L2 | todo | — | ninguna | 3h | Split `snapshots/[id]/edit/page.tsx` (856→200 líneas). |
| T-29.9 | 29 | L1 | todo | — | ninguna | 4h | Split otros 7 componentes >200 líneas. |

> **Nota**: los archivos referencian las microtareas como `T-28.X` adentro del doc — al delegar, ajustar a `T-29.X` o usar el ID del doc.

### Fases 30/31/32 — Operativas (no programación)

> Estas 3 fases son **playbooks ejecutables**, no microtareas de código (excepto T-32.1 a T-32.6 — automatizaciones del onboarding).

| ID | Phase | L | Status | Owner | Dependencias | ETA | Descripción corta |
|---|---|---|---|---|---|---|---|
| **T-30.x** | 30 | humano+L1 | todo | Mario | PHASE-22/23/29 | 8-10h | Production Go-Live checklist (13 pasos ordenados). |
| **T-31.x** | 31 | humano | viva | Mario | PHASE-30 | — | Runbook de incidentes (12 playbooks por síntoma). |
| **T-32.A** | 32 | humano | todo | Mario | PHASE-30 | 30 min/cliente | Playbook manual de onboarding cliente. |
| T-32.1 | 32 | L1 | todo | — | ninguna | 1.5h | Email templates en `docs/customers/email-templates/`. |
| T-32.3 | 32 | L2 | todo | — | T-32.1 | 4h | Wizard `/welcome` post-OAuth (4 pasos). |
| T-32.6 | 32 | L1 | todo | — | T-32.3 | 1h | Tutorial inline en chat para clientes nuevos. |
| T-32.4 | 32 | L1 | todo | — | T-32.3 | 1.5h | Snapshot pre-seleccionado por rubro en wizard. |
| T-32.2 | 32 | L2 | todo | — | T-32.1 | 3h | Cron de follow-up automático (30min, 24h, 7d). |
| T-32.5 | 32 | L2 | todo | — | T-32.2 | 2.5h | UI `/admin/onboarding` con pipeline visual. |

---

## 📊 Vista por nivel

### Si sos L1 (Haiku / Sonnet pequeño)

Tareas mecánicas, sin decisiones arquitectónicas. Tomá una de estas:

- T-16.3, T-16.6 (tests)
- T-17.3, T-17.4, T-17.5, T-17.6 (QA + validation)
- T-19.5, T-19.6 (schema + helper)
- T-20.2, T-20.6 (schema + tests scaffolder)
- T-21.1, T-21.6 (schema + regex detector)
- T-22.1, T-22.2, T-22.3, T-22.4, T-22.5 (CI/CD + monitoring)
- T-23.6 (audit log security)
- T-24.1, T-24.2, T-24.3, T-24.4, T-24.5, T-24.6 (docs onboarding — 100% redacción)
- T-25.5, T-25.6 (Sentry + console.log cleanup)
- T-26.2, T-26.5 (webhook schema + retry cron)
- T-27.2, T-27.4, T-27.5 (i18n traducción + a11y + contrast)
- T-29.1, T-29.2, T-29.10, T-29.12 (cleanup deuda técnica)
- T-29.9 (split componentes — repetitivo pero alto volumen)
- T-32.1, T-32.4, T-32.6 (templates + wizard refinements + tutorial inline)

**Total L1 disponible**: 38 tareas, ~32-37 horas en total.

### Si sos L2 (Sonnet completo)

Lógica de negocio acotada. Tomá una de estas:

- T-16.1, T-16.2, T-16.4, T-16.5 (tests E2E + multi-tenant + benchmark)
- T-17.1, T-17.2 (playbooks con humano — coordinar)
- T-19.1, T-19.2, T-19.3, T-19.4 (Auto-Lesson Loop)
- T-20.3, T-20.4, T-20.5 (Skill Gap Detection)
- T-21.2, T-21.4, T-21.5 (Continuous Learning)
- T-18.2, T-18.3 (features avanzadas)
- T-22.6, T-22.7 (Vercel deploy + Dependabot)
- T-23.1, T-23.2, T-23.4, T-23.5 (crypto + token rotation + scope validation)
- T-25.1, T-25.2, T-25.3, T-25.4 (Pino + reqId + métricas + cache)
- T-26.1, T-26.3, T-26.4, T-26.6 (webhook receiver + dispatcher + handlers + UI)
- T-27.1, T-27.3, T-27.6 (i18n + dark mode + focus styles)
- T-29.3, T-29.4, T-29.5, T-29.6, T-29.7, T-29.8, T-29.11 (deuda técnica L2)
- T-32.2, T-32.3, T-32.5 (cron follow-up + wizard /welcome + admin onboarding)

**Total L2 disponible**: 40 tareas, ~80-90 horas en total.

### Si sos L3 (Opus)

Arquitectura, decisiones transversales, refactors complejos:

- T-20.1 (skill propose_new_skill + hook runtime)
- T-21.3 (proposer con Gemini que sugiere edits al system prompt)
- T-23.3 (OAuth real GHL — provider completo)
- T-18.1 (streaming SSE — toca el runtime del agente)
- T-18.4 (multi-agente avanzado)

**Total L3 disponible**: 5 tareas, ~20-26 horas en total.

---

## 🧭 Rutas de ejecución sugeridas

### Ruta "Producción YA" (mínimo para demo a clientes)

1. T-16.2 (multi-tenant tests — bloqueante)
2. T-16.1 (E2E test runtime)
3. T-17.5 → T-17.4 → T-17.1 (validación QA básica)
4. T-17.3 (telegram sigue vivo)

**Tiempo total**: ~6-7 horas.

### Ruta "Calidad" (cubrir deuda técnica)

Ruta producción + T-16.3, T-16.5, T-16.6, T-17.6, T-17.2

**Tiempo total**: ~12 horas.

### Ruta "Uroboros V2" (escalado de auto-aprendizaje — diferenciador)

Después de "Calidad":
1. T-19.5 → T-19.6 → T-19.1 → T-19.2 → T-19.3 → T-19.4 (Auto-Lesson Loop completa)
2. T-20.2 → T-20.1 → T-20.4 → T-20.6 → T-20.3 → T-20.5 (Skill Gap Detection)
3. T-21.1 → T-21.6 → T-21.2 → T-21.3 → T-21.5 → T-21.4 (Continuous Learning)

**Tiempo total**: ~33-40 horas adicionales. Esta es la ruta que convierte el producto en una **plataforma que se mejora sola** — diferencial frente a cualquier wrapper de GHL.

### Ruta "Performance" (latencia + UX)

T-18.1 (streaming SSE) — alto impacto en UX, alta complejidad.

### Ruta "Producción para Clientes Externos"

Bloqueante para onboardear clientes que no son AD Media interno:

1. **PHASE-23 completa** — token encryption + OAuth real + scope validation (~12h)
2. **PHASE-22 mínima** — T-22.1, T-22.3, T-22.5, T-22.6 (CI + health + backup + Vercel deploy) (~3.5h)
3. **PHASE-24 mínima** — T-24.1, T-24.2, T-24.3 (README + DEPLOYMENT + SECURITY) (~3.5h)
4. **PHASE-17** completa (~4h)

**Tiempo total**: ~23 horas. Después de esto: lista para presentar a clientes externos.

### Ruta "Onboarding de equipo"

100% L1, redacción pura. Útil para que un nuevo desarrollador entre en < 1 día:

1. T-24.1 README
2. T-24.2 DEPLOYMENT
3. T-24.4 CONTRIBUTING
4. T-24.5 GitHub templates
5. T-24.6 ADRs

**Tiempo total**: ~6 horas. Bajo riesgo, alto valor de escalado.

### Ruta "Go-Live a Producción"

Para el día que Mario decida abrir clientes externos:

1. **PHASE-29 cerrada** (deuda técnica resuelta) — ~25h L1/L2.
2. **PHASE-30 ejecutada** (provisioning + deploy + smoke) — ~8-10h humano + L1.
3. **PHASE-31 leído** (incident runbook impreso/accesible) — ~30 min lectura.
4. **PHASE-32 Parte A ejecutada** con 1 cliente piloto — ~30 min.

**Tiempo total al primer cliente externo**: ~35h. Dispersable en 1 semana.

### Ruta "Self-service onboarding"

Para escalar a 10+ clientes/mes sin saturar a Mario:

1. PHASE-32 Parte B completa (T-32.1 a T-32.6) — ~13.5h L1/L2.
2. T-25.5 Sentry para detectar errores temprano — 1h.
3. T-22.4 uptime monitoring activo — 30 min.

**Tiempo total**: ~15h. Después de esto: cliente desde click email a CRM operativo en < 15 min sin Mario.

---

## 📝 Reglas de update

1. **Inmediatamente al tomar una tarea**: marcar `status: "in_progress"` con tu modelo + fecha.
2. **Al terminar**: marcar `status: "done"` + fecha de cierre.
3. **Si encontrás dependencia oculta**: actualizá la columna `dependencias`.
4. **Si descubrís un bug nuevo**: NO lo agregues acá — abrí issue/PR aparte y referencialo.
5. **No saltees prioridades**: si tomás algo de "MEDIA" antes de cerrar "CRÍTICA", justificá por qué (ej: bloqueado externamente).

---

## 🔍 Quick reference: archivos clave

| Necesitás... | Archivo |
|---|---|
| Detalle de una microtarea | `PHASE-NN-*.md` |
| Convenciones (L1/L2/L3, formato) | `plans/CONVENTIONS.md` |
| Decisiones inmutables D-NN | `app_inteligencia/CONTEXT.md` |
| Reglas duras del repo | `app_inteligencia/AGENTS.md` |
| Estado de skills | `docs/skills_migration_status.md` |
| Gaps API GHL | `docs/ghl_api_gaps.md` |
| Plan activo (XML) | `app_inteligencia/PLAN.md` |

---

## 📈 Métricas para Mario

Al cerrar la **Ruta Uroboros V2**, el sistema tendrá:

- 🤖 **Auto-aprendizaje**: 20-50 lecciones nuevas/semana sin intervención manual.
- 🧠 **Auto-mejora de capacidades**: 1-3 skills nuevas/mes propuestas por el sistema.
- 📊 **Auto-evolución del prompt**: 5-10 propuestas/mes de mejora a SOUL.md curadas por humano.
- ⚡ **Tiempo de onboarding** de nuevo modelo entrante: < 30 min (este BACKLOG + leer 1 phase doc).

Es lo que diferencia a una plataforma viva de un wrapper estático.
