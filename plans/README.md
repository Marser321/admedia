# Plans — Índice maestro

> Esta carpeta contiene el plan de construcción completo de la plataforma Inteligencia GHL, dividido por fases. Cada fase es un archivo `PHASE-NN-*.md` con sus microtareas.

> ⚡ **Si sos un modelo nuevo entrando**: el foco operativo actual es **[PULIDO-BACKLOG-2026-05-06.md](PULIDO-BACKLOG-2026-05-06.md)**. `BACKLOG.md` queda como backlog historico/amplio hasta reconciliar todas las fases.

## Cómo usar esta carpeta

1. Leé [BACKLOG.md](BACKLOG.md) → agarrás la próxima tarea según tu nivel y prioridad.
2. Leé [CONVENTIONS.md](CONVENTIONS.md) — formato de microtareas y clasificación L1/L2/L3.
3. Abrí el `PHASE-NN-*.md` correspondiente para el detalle ejecutable.
4. Si la microtarea no encaja o detectás bug bloqueante, **frená y abrí issue antes de codear**.

## Estado de fases

| Fase | Archivo | Estado | Owner | Cierre |
|---|---|---|---|---|
| 0 | (cerrada en `../PLAN.md`) | ✅ done | Mario | 2026-05-04 |
| 1 | [PHASE-01-skills-registry.md](PHASE-01-skills-registry.md) | ✅ done | Mario | 2026-05-04 |
| 2 | [PHASE-02-web-app.md](PHASE-02-web-app.md) | ✅ done | Mario | 2026-05-04 |
| 3 | [PHASE-03-learning-loop.md](PHASE-03-learning-loop.md) | ✅ done | Mario | 2026-05-04 |
| 4 | [PHASE-04-snapshots.md](PHASE-04-snapshots.md) | ✅ done | Mario | 2026-05-04 |
| 5 | [PHASE-05-proactive-engine.md](PHASE-05-proactive-engine.md) | ✅ done | Mario | 2026-05-04 |
| 6 | [PHASE-06-expert-architect.md](PHASE-06-expert-architect.md) | ✅ done | Mario | 2026-05-04 |
| 7 | [PHASE-07-web-prompt-engineer.md](PHASE-07-web-prompt-engineer.md) | ✅ done | Mario | 2026-05-04 |
| 8 | [PHASE-08-ui-ux.md](PHASE-08-ui-ux.md) | ✅ done | Mario | 2026-05-04 |
| 9 | [PHASE-09-deep-features.md](PHASE-09-deep-features.md) | ✅ done | Mario | 2026-05-05 |
| 10 | [PHASE-10-ai-orchestration.md](PHASE-10-ai-orchestration.md) | ✅ done | Mario | 2026-05-05 |
| 11 | (cerrada en `../PLAN.md`) | ✅ done | Mario | 2026-05-05 |
| 12 | [PHASE-12-snapshot-evolution.md](PHASE-12-snapshot-evolution.md) | ✅ done (T-12A.3/4 → Fase 14) | Opus | 2026-05-05 |
| 13 | [PHASE-13-legacy-migration-and-pages.md](PHASE-13-legacy-migration-and-pages.md) | ✅ con caveats | L1/L2 | 2026-05-05 |
| 14 | [PHASE-14-smoke-test-and-visual-mapping.md](PHASE-14-smoke-test-and-visual-mapping.md) | ✅ con caveats | L1/L2/L3 | 2026-05-05 |
| 15 | [PHASE-15-bug-fixes-pendientes.md](PHASE-15-bug-fixes-pendientes.md) | ✅ done | L1/L2 | 2026-05-05 |
| 16 | [PHASE-16-test-suite-completion.md](PHASE-16-test-suite-completion.md) | done / baseline verde | L1/L2 | 2026-05-06 |
| 17 | [PHASE-17-functionality-validation.md](PHASE-17-functionality-validation.md) | 📋 ready | L1 + humano | — |
| 18 | [PHASE-18-advanced-features.md](PHASE-18-advanced-features.md) | 📋 candidate | L2/L3 | — |
| 19 | [PHASE-19-uroboros-auto-lesson-loop.md](PHASE-19-uroboros-auto-lesson-loop.md) | 📋 candidate | L2/L3 | — |
| 20 | [PHASE-20-uroboros-skill-gap-detection.md](PHASE-20-uroboros-skill-gap-detection.md) | 📋 candidate | L2/L3 | — |
| 21 | [PHASE-21-uroboros-continuous-learning.md](PHASE-21-uroboros-continuous-learning.md) | 📋 candidate | L1/L2/L3 | — |
| 22 | [PHASE-22-operational-hardening.md](PHASE-22-operational-hardening.md) | 📋 ready | L1/L2 | — |
| 23 | [PHASE-23-security-hardening.md](PHASE-23-security-hardening.md) | 📋 ready | L2/L3 | — |
| 24 | [PHASE-24-onboarding-docs.md](PHASE-24-onboarding-docs.md) | 📋 ready | L1 | — |
| 25 | [PHASE-25-performance-observability.md](PHASE-25-performance-observability.md) | 📋 ready | L1/L2 | — |
| 26 | [PHASE-26-webhooks-inbound.md](PHASE-26-webhooks-inbound.md) | 📋 ready | L1/L2 | — |
| 27 | [PHASE-27-i18n-darkmode-a11y.md](PHASE-27-i18n-darkmode-a11y.md) | 📋 ready | L1/L2 | — |

**Pista de ejecución actual**:
- Fases historicas siguen en proceso de reconciliacion documental.
- **Backlog de Pulido es el foco activo**; Sprint 1 quedo completado con build, CI y seguridad critica.
- Fuente operativa: [PULIDO-BACKLOG-2026-05-06.md](PULIDO-BACKLOG-2026-05-06.md).
- Fase 16 ya tiene tests verdes en el baseline local y se revisara durante T-PUL-09.

**Las 3 fases del Uroboros V2** (19, 20, 21) son las que convierten al producto en una **plataforma que se mejora a sí misma**:
- 19 — el sistema **aprende sin esperar input** (auto-cierre + auto-extracción de lecciones)
- 20 — el sistema **detecta sus propios gaps** (auto-sugerencia de skills nuevas)
- 21 — el sistema **mejora cómo razona** (telemetry → propuestas de edits a SOUL.md/GLOBAL_RULES.md)

Todas mantienen gate humano: Mario aprueba cada cambio (D-LEARN). El sistema NO se modifica sin curación.

**Fases para producción** (22, 23, 24):
- 22 — **Operational Hardening** — CI/CD, health checks, backups, monitoring (mostly L1)
- 23 — **Security Hardening** — token encryption AES-256, OAuth real GHL, scope validation, audit log (BLOQUEANTE para clientes externos)
- 24 — **Onboarding Docs** — README, DEPLOYMENT, SECURITY, CONTRIBUTING, ADRs (100% L1, redacción pura)

**Skills meta agregadas**: 4 SKILL.md nuevas (`00-router`, `context-hygiene`, `rpiv-gate`, `vertical-slicer`) — ahora las 12 skills mandatorias del AGENTS.md tienen su prompt asentado.

## Reparto de trabajo por nivel

Cada microtarea está clasificada para optimizar costo y velocidad:

- **[L1]** — Haiku / Sonnet pequeño. Mecánica pura.
- **[L2]** — Sonnet. Lógica acotada.
- **[L3]** — Opus. Arquitectura y decisiones transversales.

Ver [CONVENTIONS.md §1](CONVENTIONS.md#1--niveles-de-complejidad) para los criterios.

### Distribución estimada por fase

| Fase | L1 | L2 | L3 | Total |
|---|---|---|---|---|
| 1 — Skills Registry | 8 | 4 | 3 | 15 |
| 2 — Web app | 6 | 8 | 4 | 18 |
| 3 — Learning loop | 4 | 5 | 4 | 13 |
| 4 — Snapshots | 6 | 4 | 2 | 12 |

(Las cifras se actualizan cuando cada fase se redacta en detalle. Hoy solo Fase 1 está completa.)

## Documentos de soporte

- **[BACKLOG.md](BACKLOG.md)** — ⚡ índice operativo de TODAS las microtareas pendientes (priorizadas, con dependencias y ETAs).
- [CONVENTIONS.md](CONVENTIONS.md) — formato de microtareas y clasificación de niveles.
- [../AGENTS.md](../AGENTS.md) — contrato GSD del monorepo (skills mandatorias, reglas duras).
- [../CONTEXT.md](../CONTEXT.md) — decisiones inmutables `D-NN`.
- [../PLAN.md](../PLAN.md) — plan GSD/XML de la fase activa (estado oficial).
- [../docs/skills_migration_status.md](../docs/skills_migration_status.md) — inventario de las 70 skills formales.
- [../docs/ghl_api_gaps.md](../docs/ghl_api_gaps.md) — qué endpoints GHL no soportan creación programática.
- [../../AGENTS.md](../../AGENTS.md) — manifesto del repo a nivel raíz (entrada para modelos nuevos).

## Reglas para modificar planes

- Cualquier cambio en una fase **activa** se discute con humano antes de aplicar.
- Las fases **pendientes** se pueden refinar libremente, pero no ejecutar.
- Una microtarea nueva se agrega siguiendo la plantilla de [CONVENTIONS.md §7](CONVENTIONS.md#7--plantilla-copiable-de-microtarea).
- Para cerrar una fase: marcar todas las microtareas `done`, actualizar este README, mover el bloque a "archivado" en `../PLAN.md`, y abrir la siguiente.
