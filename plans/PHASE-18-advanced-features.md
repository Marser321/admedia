# PHASE 18 — Advanced Features & Scaling

> **Estado**: 📋 candidato
> **Predecesoras**: Fase 17 (QA completo)
> **Owner sugerido**: L3 (Opus) para arquitectura, L2 (Sonnet) para features

---

## 🎯 Contexto

Una vez que la plataforma es estable y testeada (Fase 15-17), el siguiente paso es escalar sus capacidades técnicas y operativas para manejar agencias de gran volumen y mejorar la experiencia de usuario (latencia).

---

## 📋 Microtareas Sugeridas

### T-18.1 [L3] — Streaming SSE para respuestas del Chat

**Objetivo**: eliminar la espera de "pantalla en blanco" mientras Gemini genera la respuesta. Implementar Server-Sent Events (SSE) desde las API routes de Next.js hasta la UI.

**Componentes**:
- `AgentRuntime`: debe soportar callbacks parciales o devolver un `ReadableStream`.
- `API Route`: transformar el loop de Gemini en un stream de tokens.
- `ChatInterface`: manejar el stream y actualizar el mensaje en tiempo real.

---

### T-18.2 [L2] — Importación de Snapshots vía URL Externa

**Objetivo**: permitir que los usuarios importen configuraciones de GHL compartidas públicamente (o vía JSON/YAML en crudo desde un gist/URL).

**Flujo**:
- Input de URL en `/snapshots`.
- Fetch del contenido.
- Validación zod contra el schema de snapshots.
- Guardado como `kind: custom` en la DB.

---

### T-18.3 [L2] — Integración de Logger Estructurado (Pino)

**Objetivo**: reemplazar los `console.log/error` por un sistema de logging profesional que permita trazar requests, inyectar `locationId` en cada log, y exportar a servicios externos (Datadog, Axiom, etc.).

---

### T-18.4 [L3] — Orquestación Multi-Agente Avanzada

**Objetivo**: evolucionar el `agent_router` actual. Crear agentes especializados por rubro (Legal, Sales, Support) que mantengan su propio contexto y "personalidad" dentro de una misma conversación.

---

## 📦 Definition of Done

- [ ] Streaming SSE funcional y sin latencia percibida.
- [ ] Importador de URLs validado con 3 fuentes externas.
- [ ] Logger inyectado en todos los hot paths.
- [ ] Router capaz de delegar a 3+ agentes especialistas.
