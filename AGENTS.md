# AGENTS.md — Contrato de los agentes para la App de Inteligencia GoHighLevel

> Este archivo es el **manual del empleado** del monorepo `app_inteligencia/`: decisiones inmutables, restricciones, y protocolos. Si recién entrás al repo, leé primero el [AGENTS.md raíz](../AGENTS.md) para tener el panorama completo.

---

## 0 · Identidad del proyecto

- **Stack**: TypeScript + Node.js (monorepo npm workspaces). Web app Next.js prevista para Fase 2.
- **Tipo**: Plataforma de inteligencia externa para GoHighLevel (CRM) — multi-rol (interno + cliente).
- **Estado**: Backlog de Pulido activo; Sprint 1 completado. Ver [STATE.md](STATE.md) y [plans/PULIDO-BACKLOG-2026-05-06.md](plans/PULIDO-BACKLOG-2026-05-06.md).

### Orden de lectura obligatorio

1. [../AGENTS.md](../AGENTS.md) — manifesto del repo a nivel raíz.
2. **Este archivo** — contrato del monorepo.
3. [CONTEXT.md](CONTEXT.md) — decisiones inmutables `D-NN`.
4. [plans/CONVENTIONS.md](plans/CONVENTIONS.md) — clasificación L1/L2/L3 + formato de microtareas.
5. [plans/README.md](plans/README.md) — índice de planes y estado de fases.
6. La fase activa: Las tareas finales de consolidación están en `PLAN.md`.
7. [PLAN.md](PLAN.md) — bloque GSD/XML de la fase activa (estado oficial de tareas).

---

## 1 · Skills mandatorias

Activar siempre:
- `00-router` (al inicio de sesión nueva)
- `context-hygiene`
- `rpiv-gate`
- `vertical-slicer`
- `chain_of_thought`
- `ouroboros_cycle`
- `ghl_tutor`
- `double_confirmation`
- `context_awareness`
- `gsd_planning`
- `gsd_context`
- `gsd_agents`

Activar según tipo:
- `ghl-bridge` (para interacciones con GoHighLevel API)
- `saas-auth-stack` (si se desarrolla una interfaz web con autenticación)

---

## 1.5 · Mapa del monorepo

```
app_inteligencia/
├── AGENTS.md                  ← este archivo
├── CONTEXT.md                 decisiones inmutables D-NN
├── PLAN.md                    bloque GSD/XML de fase activa
├── README.md                  setup y estado
├── package.json               workspaces npm
├── tsconfig.base.json         config TS compartido
├── plans/                     planes detallados por fase + CONVENTIONS
├── skills/                    skills GSD/meta (chain_of_thought, ouroboros…)
├── assets/agent/              SOUL.md, GLOBAL_RULES.md, KNOWLEDGE.md
├── packages/
│   ├── core/                  ⭐ motor (importable como @inteligencia/core)
│   │   └── src/
│   │       ├── config.ts          loadConfig (zod-validated)
│   │       ├── ghl/
│   │       │   ├── client.ts      createGhlClient
│   │       │   ├── tools.ts       52 funciones legacy (TOOL_FUNCTIONS)
│   │       │   └── declarations.ts  function declarations Gemini
│   │       ├── agent/
│   │       │   ├── persona.ts     loadAgentPersona (SOUL.md)
│   │       │   └── runtime.ts     createAgentRuntime + key rotation
│   │       ├── skills/
│   │       │   └── types.ts       interfaz Skill + SkillsRegistry
│   │       └── index.ts           barrel
│   └── telegram-adapter/      bot Telegram que consume el core
└── apps/
    └── web/                   Next.js (placeholder Fase 2)
```

## 2 · Reglas duras del repo

### Lenguaje
- TypeScript estricto. Cero `any`. Cero `@ts-ignore`. Si necesitás `any`, **frená y discutí**.
- Logs con `console.log/error` están permitidos en el adapter (Telegram), pero el core no debe loggear directamente — debe exponer eventos.
- Imports relativos dentro de un package. Imports cross-package vía `@inteligencia/core` (workspace).

### Estilo
- Consistencia en el código existente. Si se introduce UI, se definirá en `CONTEXT.md`.
- Componentes < 200 líneas; si excede, descomponer.

### Estado y data
- Estado UI compartido → Zustand store dedicado (si aplica).
- Data remoto → TanStack Query o RSC (si aplica).
- URL state → `nuqs` (si aplica).
- Validación → `zod` (si aplica).

### DB y persistencia
- Se definirá en `CONTEXT.md` si se requiere una DB persistente más allá de la base de conocimiento actual.

### Auth y seguridad
- Cookies httpOnly + secure + sameSite=lax (si aplica).
- **Nunca** tokens en localStorage.
- Variables de entorno: `.env.local` (gitignored), `.env.example` con keys vacías.
- Cero credenciales en código.

### Performance
- Optimización de rendimiento para interacciones con GHL y procesamiento de IA.

### A11y
- Accesibilidad considerada si se desarrolla una interfaz de usuario.

### Git
- Conventional commits: `feat(ghl): T-1 create custom fields`.
- Una rebanada vertical = un commit (idealmente) o un PR.
- Branch por feature: `feat/<slice-id>-<descripción>`.

---

## 3 · Do NOT (categórico)

- ❌ Instalar dependencias sin aprobación humana explícita.
- ❌ Modificar `package.json`, `tsconfig.json`, `tsconfig.base.json` sin OK.
- ❌ Usar `any`, `@ts-ignore`, `// @ts-nocheck`.
- ❌ Hardcodear claves, tokens, IDs sensibles.
- ❌ Tocar `OPENGRAVITY/` (es el rollback/smoke test). Las extensiones van a `packages/`.
- ❌ Usar `TOOL_FUNCTIONS` directamente desde código nuevo — siempre vía `SkillsRegistry`. Solo el `legacy_bridge` (Fase 1 T-3) puede leerlo.
- ❌ Llamar a GHL sin validar `ctx.locationId` y `ctx.role` (riesgo multi-tenant).
- ❌ Saltarse la doble confirmación en skills con `confirmBeforeWrite: true`.
- ❌ Hacer side effects en webhook handlers sin idempotency.
- ❌ Usar `localStorage` para datos sensibles o tokens.
- ❌ Generar > 200 líneas en una sola tarea sin refragmentar.
- ❌ Marcar una microtarea como `done` con tests rojos o `skip` sin justificación.
- ❌ Modificar microtareas o decisiones de una fase **activa** sin discutir con humano.

---

## 4 · Protocolo de iteración (RPIV)

Para cualquier cambio no trivial:

1.  **R · Research**: leer estado, decisiones, referencias. Reformular en lenguaje llano.
2.  **P · Plan**: producir bloque XML en `PLAN.md` con decisions referenced.
3.  **I · Implement**: una tarea T-N por iteración; ≤ 200 líneas; commit atómico.
4.  **V · Validate**: ejecutar verification declarada; capturar screenshot/log/test.

Si fallás 3 veces sobre la misma tarea: **frenar**, marcar como `blocked`, escalar al humano.

### Delegación por nivel (L1/L2/L3)

Cada microtarea de los `plans/PHASE-NN-*.md` lleva una clasificación de complejidad. Resumen:

- **[L1]** — Mecánica (Haiku/Sonnet pequeño): migración 1:1, tests siguiendo plantilla, schemas zod desde JSON Schema, JSDoc.
- **[L2]** — Lógica acotada (Sonnet): implementar una skill nueva, endpoint API, componente UI, migración SQL.
- **[L3]** — Arquitectura (Opus): decisiones transversales, refactors entre packages, runtime/agente, multi-tenant security.

Detalle completo + plantilla de microtarea en [plans/CONVENTIONS.md](plans/CONVENTIONS.md). Si sos un modelo pequeño y te asignan algo `[L3]`, **frená y pedí escalación**.

---

## 5 · Higiene de contexto

- `/clear` cada ~10 mensajes o entre tareas funcionalmente distintas.
- Una sesión = una entidad funcional (ej. gestión de contactos, creación de snapshots).
- Sintetizar STATE.md al cerrar sesión.
- Si el agente se repite o alucina, abrir sesión nueva y rehidratarse desde `STATE.md` y `CONTEXT.md`.

---

## 6 · Two-AI workflow recomendado

- **Escritor**: Manus AI en este workspace (default).
- **Revisor**: instancia separada de otro LLM con prompt de auditor:
  > "Revisar el último diff. Buscar: violaciones de reglas, regresiones, riesgos de seguridad, divergencias de PLAN.md."

---

## 7 · Definition of Done

Una microtarea T-N está `done` cuando:

- [ ] Todos los items del **Criterio de aceptación** de la microtarea están verdes.
- [ ] Comando de verificación literal de la microtarea ejecutado y limpio.
- [ ] `npm run typecheck` verde (al menos para el package modificado).
- [ ] Tests del archivo tocado pasan (no `skip` salvo justificación documentada).
- [ ] PLAN.md tarea marcada `<status>done</status>`.

Una **fase** está `done` cuando:

- [ ] Todas las microtareas `done`.
- [ ] Métricas de cierre del archivo `PHASE-NN-*.md` cumplidas.
- [ ] Verificación E2E global de la fase ejecutada y reportada.
- [ ] Bloque XML movido a "archivado" en `PLAN.md`; siguiente fase abierta.
- [ ] Punteros actualizados: `AGENTS.md` raíz, `plans/README.md`, `PLAN.md`.

---

*Si el agente viola cualquier regla de este archivo, el humano lo frena, lo notifica, y la regla se endurece para impedir reincidencia.*
