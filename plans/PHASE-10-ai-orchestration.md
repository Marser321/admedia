# PHASE 10 — Orquestación de Agentes y Multi-Agencia

> **Estado**: ✅ Completada · **Predecesora**: Fase 9.

## Objetivo

Mapear y desarrollar la infraestructura para agentes de IA especializados que puedan colaborar entre sí. No se trata solo de un chatbot, sino de una red de agentes con bases de conocimiento dinámicas y enrutamiento inteligente.

## Áreas de Investigación y Desarrollo (Para Opus)

### Bloque A: Estructuras de Agentes Especializados
- **Definición de Perfiles**: Crear un registro de agentes (ej: Agente de Ventas, Agente de Soporte Técnico, Agente Estratégico).
- **Knowledge Base Swapping**: Implementar la capacidad de cambiar o inyectar fragmentos de RAG específicos según la tarea del agente.
- **Routing Engine**: Lógica para que un "Agente Orquestador" decida qué agente especialista debe atender cada consulta o tarea de GHL.

### Bloque B: Configuración y "Personalidades"
- **System Prompt Templates**: Un sistema de plantillas para definir el comportamiento, tono y límites de cada agente.
- **Tool Mapping**: Definir qué herramientas de GHL puede tocar cada agente (ej: el agente de soporte no puede mover oportunidades de pipeline, pero el de ventas sí).

### Bloque C: Interfaz de Gestión de Agentes
- **Visual Builder**: Un mapa visual (tipo diagrama) de cómo se conectan los agentes y cómo fluye la información.
- **Debug Mode (Deep Dev)**: Ver el pensamiento de cada agente involucrado en una tarea multi-agente.

---

## Tareas Refinadas (Desglose de L3 a L2/L1)

### Bloque A: Router Multi-Agente

#### T-10A.1 · [L2] Definición del Agent Registry ✅

**Contexto**: Crear la estructura/schema base para definir perfiles de agentes y sus tool mappings antes de integrarlos en un sistema vivo.

**Archivos**:
- `packages/core/src/agents/registry.ts` (crear)
- `packages/core/src/agents/types.ts` (crear)

**Dependencias**: ninguna

**Plantillas / referencias**:
- `packages/core/src/skills/registry.ts` — patrón de registro en memoria

**Implementación**:
1. Definir interfaz `AgentProfile` con `id`, `role`, `systemPrompt`, y `allowedSkills`.
2. Crear un `AgentRegistry` singleton que exponga un método `register` y `getAgent`.
3. Sembrar 3 agentes por defecto (Ventas, Soporte, Estrategia).

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.
- [x] Test unitario valida que un agente pueda registrarse y obtenerse por ID.

**Out of scope**:
- No conectar con la base de datos (in-memory por ahora).

**Comando de verificación**:
```bash
npm run typecheck
```

#### T-10A.2 · [L2] Prompt Template System ✅

**Contexto**: Implementar la función de inyección de personalidad y restricciones según el perfil del agente activo para el LLM.

**Archivos**:
- `packages/core/src/agents/prompt-builder.ts` (crear)

**Dependencias**: T-10A.1

**Plantillas / referencias**:
- `packages/core/src/runtime/gemini.ts` — patrón de construcción de contexto

**Implementación**:
1. Crear función `buildAgentContext(agent: AgentProfile, context: any)` que construya el System Prompt.
2. Interpolar dinámicamente las herramientas permitidas en el prompt.

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.
- [x] Función retorna un string estructurado válido.

**Out of scope**:
- No invocar la API del LLM.

**Comando de verificación**:
```bash
npm run typecheck
```

#### T-10A.3 · [L2] Orquestador de Intención ✅

**Contexto**: Crear una skill `router` que toma un input, clasifica la intención usando un LLM pequeño, y devuelve el ID del agente adecuado.

**Archivos**:
- `packages/core/src/skills/orchestration/router.ts` (crear)

**Dependencias**: T-10A.1

**Plantillas / referencias**:
- `packages/core/src/skills/ghl/contacts.ts` — patrón de estructura de skill

**Implementación**:
1. Implementar la interfaz `Skill` para `agent_router`.
2. Usar un prompt zero-shot en Gemini Flash para clasificar el query en uno de los IDs del registro.

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.
- [x] La skill exporta correctamente la definición y el ejecutor.

**Out of scope**:
- No ejecutar la transferencia en la UI, solo la clasificación lógica.

**Comando de verificación**:
```bash
npm run typecheck
```

### Bloque B: Dynamic RAG Pipeline

#### T-10B.1 · [L2] Schema de Indexación Vectorial ✅

**Contexto**: Extender Drizzle para soportar embeddings vectoriales para el RAG.

**Archivos**:
- `packages/core/src/db/schema.ts` (modificar)

**Dependencias**: ninguna

**Plantillas / referencias**:
- `packages/core/src/db/schema.ts` — estructura existente de Drizzle

**Implementación**:
1. Agregar tabla `knowledge_fragments` con un campo vector (o blob para SQLite vss).
2. Crear relaciones con la tabla `lessons`.

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.
- [x] `npm run db:push` no genera errores destructivos no manejados.

**Out of scope**:
- No implementar el retriever todavía.

**Comando de verificación**:
```bash
npm run typecheck
```

#### T-10B.2 · [L2] Módulo de Chunking y Embeddings ✅

**Contexto**: Implementar función para parsear markdown, fragmentarlo y generar embeddings.

**Archivos**:
- `packages/core/src/rag/ingestion.ts` (crear)

**Dependencias**: T-10B.1

**Plantillas / referencias**:
- N/A

**Implementación**:
1. Crear función `ingestDocument` que reciba texto.
2. Dividir por párrafos/títulos.
3. Usar el SDK de Gemini para llamar a la API de embeddings y guardar en DB.

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.

**Out of scope**:
- No conectar con un uploader de archivos en frontend.

**Comando de verificación**:
```bash
npm run typecheck
```

### Bloque C: Agent-to-Agent Communication

#### T-10C.1 · [L2] Protocolo de Handoff ✅

**Contexto**: Mecanismo mediante el cual un Agente cede la conversación a otro preservando historial.

**Archivos**:
- `packages/core/src/agents/handoff.ts` (crear)

**Dependencias**: T-10A.3

**Plantillas / referencias**:
- N/A

**Implementación**:
1. Crear función `executeHandoff(currentAgent, targetAgent, context)`.
2. Generar un bloque de resumen del agente saliente.

**Criterio de aceptación**:
- [x] `npm run typecheck` verde.

**Out of scope**:
- UI de notificación de handoff.

**Comando de verificación**:
```bash
npm run typecheck
```

## Estética Sugerida (Premium Vibe)
- Uso de **efectos de cristal (glassmorphism)** para representar los núcleos de procesamiento de los agentes.
- **Micro-animaciones de flujo**: Líneas de luz que conectan componentes cuando hay intercambio de datos.
- **Sombras suaves y profundas**: Para dar sensación de jerarquía en el mapa de agentes.
