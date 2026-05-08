# CONTEXT — App de Inteligencia para GoHighLevel

> Decisiones arquitectónicas inmutables. Se acumulan, nunca se borran. Si una decisión cambia, se registra una nueva con un identificador nuevo y la vieja se marca como `superseded by D-NN`.

> Cada decisión debe estar referenciada explícitamente en `PLAN.md` cuando aplica. La skill `rpiv-gate` bloqueará planes que omitan decisiones críticas.

---

## Convenciones

- **Identificador**: `D-NN` con NN cero-padded (D-01, D-02, ..., D-99).
- **Fecha**: ISO `YYYY-MM-DD`.
- **Estado**: `active` / `superseded by D-NN`.
- **Tag**: dominio (`stack`, `ghl-integration`, `ai-logic`, `data`, `workflow`).

---

## Decisiones

<decisions>

- **D-01** (2026-05-04, active, tag: stack)
  **Decisión**: Extender el stack Node.js existente de OpenGravity para la lógica de backend y la integración con GHL.
  **Por qué**: Aprovechar la base de código existente y la familiaridad con el entorno de ejecución.
  **Implicancias**: El desarrollo de nuevas funcionalidades se realizará principalmente en JavaScript/TypeScript.

- **D-02** (2026-05-04, active, tag: ghl-integration)
  **Decisión**: Utilizar el `mcp_config.json` y la estructura de `gravity-server.js` como base para la integración con la API de GoHighLevel.
  **Por qué**: Proporciona un marco probado para la interacción con GHL y la gestión de scopes de API.
  **Implicancias**: Cualquier nueva funcionalidad de GHL deberá ser expuesta a través de este mecanismo.

- **D-03** (2026-05-04, active, tag: ai-logic)
  **Decisión**: Implementar la lógica de "Chain of Thought" y el "Ciclo Ouroboros" definida en `SOUL.md` y `GLOBAL_RULES.md` para la toma de decisiones y la mentoría proactiva del agente.
  **Por qué**: Asegurar que la app de inteligencia opere de manera autónoma, proactiva y en constante evolución.
  **Implicancias**: Todas las interacciones del agente deben incluir un bloque de pensamiento (`<thought>`) y seguir el ciclo de micro-mentorías y sugerencias de mejora.

- **D-04** (2026-05-04, active, tag: data)
  **Decisión**: `KNOWLEDGE.md` será la fuente de verdad principal para la identidad de marca, servicios y filosofía de ventas de AD Media Solution.
  **Por qué**: Centralizar la información clave del negocio para que el agente pueda operar con un contexto completo.
  **Implicancias**: Se debe mantener `KNOWLEDGE.md` actualizado y accesible para el agente. Se explorará la integración de bases de datos para información estructurada de rubros y automatizaciones.

- **D-05** (2026-05-04, active, tag: workflow)
  **Decisión**: Adoptar el framework GSD (`AGENTS.md`, `CONTEXT.md`, `PLAN.md`) para la planificación, ejecución y documentación del desarrollo de la app de inteligencia.
  **Por qué**: Facilitar el desarrollo incremental, modular y colaborativo por parte de múltiples agentes, asegurando consistencia y trazabilidad.
  **Implicancias**: Todos los agentes que trabajen en el proyecto deberán adherirse estrictamente a las convenciones y protocolos definidos en estos documentos.

- **D-06** (2026-05-04, active, tag: data)
  **Decisión**: **YAML 1.2** para los rubros del catálogo de snapshots; **JSON** (JSONB en Postgres) para los snapshots persistidos en DB.
  **Por qué**: YAML es editable por humanos, soporta multiline/comments/anchors, diff-friendly en git. JSON es generado/leído por código, sin ambigüedad, indexable en Postgres.
  **Implicancias**: Validación zod estricta al cargar cada YAML del catálogo. Parser forzado a YAML 1.2 para evitar el "Norway problem". CI lint en campos string ambiguos. Referencia completa en [docs/data_model_automatizaciones.md §6](app_inteligencia/docs/data_model_automatizaciones.md).

- **D-07** (2026-05-04, active, tag: stack)
  **Decisión**: Web app con **Next.js 16** (App Router), **Auth.js v5** como fallback, modo interno V1 con `AUTH_BACKEND=internal`, **Drizzle ORM** (SQLite dev / Postgres prod), **shadcn/ui + Tailwind CSS 3.4**. Runtime `@inteligencia/core` se ejecuta in-process en API routes (no microservicio separado).
  **Por qué**: Next.js App Router ofrece RSC + API routes + middleware en un solo deploy. Drizzle es type-safe y lightweight. Tailwind 3.4 queda fijado por las instrucciones del proyecto. V1 prioriza consola interna protegida por Vercel Protection antes que portal multi-cliente.
  **Implicancias**: `apps/web/` es un workspace del monorepo que importa `@inteligencia/core`. Deploy target: Vercel (serverless). Producción con `AUTH_BACKEND=internal` requiere `ACCESS_PROTECTION=vercel`.

- **D-08** (2026-05-04, active, tag: ghl-integration)
  **Decisión**: Aislamiento multi-tenant por `locationId`. El `locationId` viaja desde la sesión Auth.js → `SessionContext` → cada skill call. Queries SQL siempre incluyen `WHERE location_id = ?`. Internos acceden a todas las locations; clientes solo a la suya.
  **Por qué**: Decisión D-AUD exige aislamiento desde día uno. El patrón filter-at-query es simple, auditable, y compatible con RLS futuro en Postgres.
  **Implicancias**: Todo endpoint y query debe recibir `locationId` del contexto de sesión, nunca de parámetros del cliente. Tests de aislamiento obligatorios.

- **D-09** (2026-05-04, active, tag: stack)
  **Decisión**: El bridge web ↔ core instancia `createAgentRuntime()` por request en API routes. Historial se persiste en DB (tabla `messages`), no en memoria. V1 sin WebSocket — respuestas vía fetch estándar (streaming con SSE evaluado para V2).
  **Por qué**: Per-request es stateless, compatible con serverless (Vercel). DB como fuente de verdad del historial permite que Telegram y Web compartan conversaciones del mismo usuario.
  **Implicancias**: Cada request reconstruye el historial desde DB. Latencia aceptable para conversaciones cortas; optimización con cache en V2.

- **D-10** (2026-05-04, active, tag: data)
  **Decisión**: Schema de DB mínimo: `users` (con role + location_id opcional), `sessions` (Auth.js managed), `conversations` (agrupan mensajes), `messages` (role + content + tool_calls), `lessons_pending` y `lessons_approved` (placeholders Fase 3).
  **Por qué**: Schema normalizado permite queries eficientes por usuario, location, y conversación. Placeholders de lecciones evitan migración destructiva en Fase 3.
  **Implicancias**: Drizzle genera migraciones incrementales. Schema se extiende con `ALTER TABLE` en fases futuras, no se reescribe.

- **D-11** (2026-05-04, active, tag: data)
  **Decisión**: Vector store dual: **SQLite FTS5** para dev local (full-text search nativo, sin deps extras) y **pgvector** para prod (embeddings reales). Abstracción `LessonStore` en `@inteligencia/core/learning/` con dos implementaciones. Embeddings con **Gemini `text-embedding-004`** (768 dims).
  **Por qué**: FTS5 permite iterar rápido sin infraestructura. pgvector extiende el Postgres existente sin servicio aparte. Gemini embeddings reutilizan las API keys del stack.
  **Implicancias**: En dev, la búsqueda es por ranking textual (BM25). En prod, es por distancia coseno sobre embeddings. La interfaz `LessonStore` abstrae la diferencia.

- **D-12** (2026-05-04, active, tag: data)
  **Decisión**: Schema `LessonCandidate` estructurado con: title, problem, context, stepsApplied[], skillsUsed[], outcome, risks, tags[], visibility (private|cross-tenant), version, supersededBy. El humano elige visibilidad al aprobar. Default: `cross-tenant`.
  **Por qué**: Estructura rica permite búsqueda facetada y citación precisa en modo tutor. Visibilidad explícita cumple D-AUD sin sobre-privatizar patrones genéricos.
  **Implicancias**: El prompt de extracción (D-14) debe generar JSON que mapee a este schema. Validación zod estricta antes de persistir.

- **D-13** (2026-05-04, active, tag: workflow)
  **Decisión**: Cierre de caso **V1 solo explícito**: botón "Cerrar caso" en `/cases`. No hay heurística automática en V1 para evitar ruido en la cola. Al cerrar → `POST /api/lessons/extract` genera `LessonCandidate`.
  **Por qué**: Curación humana (D-LEARN) empieza desde la decisión de qué casos merecen captura. Auto-trigger genera basura que el humano abandona.
  **Implicancias**: Casos sin cierre explícito no generan lecciones. V2 puede agregar sugerencia de cierre por inactividad.

- **D-14** (2026-05-04, active, tag: ai-logic)
  **Decisión**: Prompt de extracción estructurado que recibe historial completo de la conversación y produce JSON validable con zod. Incluye benchmark inicial de calidad: 5 conversaciones de referencia con output esperado. Cualquier cambio al prompt requiere re-correr el benchmark.
  **Por qué**: Output JSON permite persistencia directa sin parsing manual. Benchmark previene regresiones en la calidad de extracción.
  **Implicancias**: Si Gemini no genera JSON válido, fallback a texto crudo como `problem`. El benchmark se almacena en `packages/core/src/learning/__tests__/fixtures/`.

- **D-15** (2026-05-05, active, tag: ai-logic)
  **Decisión**: Personalidad de Tutor Adaptativa basada en el nivel de marketing del usuario (Principiante, Intermedio, Experto). La app utiliza etiquetas `<tutor-insight>` para inyectar contenido pedagógico en tiempo real.
  **Por qué**: Democratizar el uso de GHL permitiendo que usuarios sin experiencia aprendan la estrategia mientras operan la herramienta.
  **Implicancias**: El agente debe consultar `marketingLevel` del contexto antes de generar respuestas. Los componentes UI de tutoría deben ser visualmente distintos (estética ámbar/institucional).

- **D-16** (2026-05-05, active, tag: workflow)
  **Decisión**: Sistema de Mapeo Visual mediante capturas reales de GHL (`visual-mapping`). Se utilizarán para entrenar al agente y proporcionar tutoriales visuales paso a paso al usuario.
  **Por qué**: Cerrar la brecha entre la automatización invisible y la interfaz manual que el usuario conoce, mejorando la confianza y la educación.
  **Implicancias**: Se requiere un repositorio de assets en `public/visual-mapping/`. El agente debe referenciar estos archivos cuando explique tareas manuales.

</decisions>

---

## Decisiones obsoletas (histórico)

<!-- Cuando una D se reemplaza, copiarla aquí con la nota -->

---

*El motor de decisiones del proyecto vive acá. La skill `rpiv-gate` valida que estas decisiones estén referenciadas en cada PLAN.md activo.*
