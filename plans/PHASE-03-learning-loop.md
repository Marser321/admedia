# PHASE 03 — Learning loop + tutor RAG

> **Estado**: ✅ done  ·  **Predecesora**: Fase 2.  ·  **Sucesora**: Fase 4.

## Objetivo

Convertir cada caso resuelto en una **lección candidata** que (tras curación humana) entra al knowledge base vectorial. El tutor RAG usa esa base para responder preguntas y proponer ejecuciones más afinadas en cada cliente nuevo.

Esto hace real la promesa del negocio: "el sistema se entrena con cada problema que resuelve" — pero con humano al volante (decisión `D-LEARN`).

## Decisiones referenciadas

- `D-LEARN` Curación humana + RAG. Sin auto-ingest.
- `D-AUD` Lecciones segregadas por sensibilidad: las que tocan info de cliente quedan privadas; las generales (patrones de configuración) son cross-tenant.
- `D-03` Chain of Thought + ouroboros — la captura usa ese ciclo como input.

## Resultado esperado

1. **Captura**: al cerrar un caso (heurística: usuario marca resuelto en `/cases`, o N turnos sin nuevas tool calls), el agente genera una `LessonCandidate` estructurada.
2. **Cola de aprobación** en `/admin/lessons` (vista web): editar, aprobar, descartar, fusionar con lección existente.
3. **Indexación**: lección aprobada → embeddings → vector store (pgvector o Qdrant local). Decidir en T-1.
4. **Tutor RAG**: cuando un cliente pregunta "cómo configuro X", el agente recupera top-K lecciones relevantes + entradas de `KNOWLEDGE.md` y responde en modo tutor (sin ejecutar). Cuando un internal pide "hacé X", el agente combina lecciones + skills y propone ejecución.
5. **Versionado**: lecciones tienen `version`, `created_at`, `superseded_by`. Aprobar una nueva que reemplaza otra archiva la vieja.

## Verificación E2E global

1. Internal resuelve un caso de migratorio (crea custom fields, configura workflow).
2. Cierra el caso desde `/cases`.
3. Aparece en `/admin/lessons` una `LessonCandidate` con: problema, contexto rubro, pasos aplicados, skills usadas, riesgos.
4. Internal edita el título, agrega tags, aprueba.
5. La lección queda en el vector store.
6. Otro cliente abre chat y pregunta "cómo seguir documentos de visa". El agente recupera la lección, responde en modo tutor.
7. Búsqueda semántica devuelve top-3 lecciones relevantes en < 500 ms.

---

## Microtareas (esqueleto)

### Bloque A — Diseño (L3)

- **T-1 [L3]** Decidir vector store: pgvector (extiende Postgres existente) vs Qdrant (servicio aparte). Salida: D-NN nueva.
- **T-2 [L3]** Diseñar el schema `LessonCandidate` y `Lesson` (campos, relaciones, versionado, segregación interna/cross-tenant).
- **T-3 [L3]** Diseñar la heurística de cierre de caso: cuándo se dispara captura, cómo se evita ruido (sesiones triviales sin lecciones útiles).
- **T-4 [L3]** Diseñar el prompt de extracción de lección (qué le pedimos al agente al cerrar un caso) — prompt engineering crítico.

### Bloque B — Backend de captura (L2)

- **T-5 [L2]** Implementar el handler de "case closed" en `@inteligencia/core` que dispara la generación de `LessonCandidate`.
- **T-6 [L2]** Endpoint `POST /api/lessons/candidate` que recibe la lección generada y la persiste en cola.
- **T-7 [L2]** Endpoint `POST /api/lessons/:id/approve` (solo internal) que indexa al vector store.
- **T-8 [L2]** Cliente del vector store (cliente Postgres pgvector o cliente Qdrant) — abstracción mínima en `@inteligencia/core/learning/`.
- **T-9 [L2]** Búsqueda semántica: función `searchLessons(query, ctx)` que filtra por tenant + relevancia.

### Bloque C — UI de admin (L2)

- **T-10 [L2]** Página `/admin/lessons` con cola pendiente, filtros, búsqueda.
- **T-11 [L2]** Editor de lección (título, descripción, tags, supersede-link).
- **T-12 [L2]** Vista de lecciones aprobadas con histórico de versiones.

### Bloque D — Integración con runtime (L2)

- **T-13 [L2]** Modificar `runtime.process()` para que, antes de responder, busque lecciones relevantes y las inyecte en el prompt como contexto adicional.
- **T-14 [L2]** Implementar el "modo tutor" cuando el cliente hace una pregunta abierta: el agente cita lecciones, no ejecuta.

### Bloque E — QA (L1)

- **T-15 [L1]** Tests de relevancia: dado un set de 20 lecciones, verificar que `searchLessons` devuelve top-3 esperado.
- **T-16 [L1]** Tests de aislamiento: una lección privada de cliente A no debe aparecer en la búsqueda del cliente B.
- **T-17 [L1]** Documentar el flujo end-to-end en `apps/web/docs/learning_loop.md`.
- **T-18 [L1]** Cerrar fase: actualizar punteros.

---

## Riesgos conocidos

- **Lecciones de baja calidad**: si la heurística de captura se dispara mucho, la cola se llena de basura y el humano la abandona. Mitigación: T-3 define el threshold conservadoramente; siempre se puede ajustar después.
- **Filtrado entre tenants**: una lección privada que aparece en otro tenant es leak grave. Mitigación: tests T-16 son blocker.
- **Embeddings caros**: si cada caso genera embeddings, OpenAI api $$. Mitigación: evaluar embeddings locales (Xenova/transformers.js o BGE) — T-1 lo evalúa.
- **Modelo del prompt de extracción degrada**: T-4 establece un benchmark inicial; cualquier cambio al prompt requiere re-correr el benchmark.

---

*Este archivo se completa con detalles L1/L2/L3 al cerrar Fase 2.*
