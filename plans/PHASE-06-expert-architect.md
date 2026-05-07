# PHASE 06 — Arquitecto Experto (Razonamiento y UI)

> **Estado**: 🟢 active  ·  **Predecesora**: Fase 5.  ·  **Sucesora**: Fase 7 (TBD).

## Objetivo

Convertir al agente en un consultor de alto nivel. Antes de ejecutar cambios a lo loco, el agente debe investigar (`plan_architecture`), presentar una propuesta visual en el chat (Action Proposal), y tras la aprobación, orquestar múltiples habilidades de GHL secuencialmente para implementar el *blueprint*.

## Microtareas

### Bloque A: Motor de Razonamiento

#### [L3] T-6A.1: Implementar `plan_architecture`
- **File**: `packages/core/src/skills/internal/plan_architecture.ts`
- **Descripción**: Una skill interna que toma un requerimiento (ej. "Sistema para webinarios"), hace RAG sobre las lecciones (Fase 3), y genera un JSON con el plan estructurado (campos a crear, pipelines, workflows).
- **Verification**: La skill retorna un JSON validado por Zod que representa el *Blueprint*. Registrada en `index.ts`.

#### [L3] T-6A.2: Orquestación en `AgentRuntime`
- **File**: `packages/core/src/agent/runtime.ts`
- **Descripción**: Modificar el motor para que pueda interpretar que debe encadenar múltiples llamadas a GHL. Si el usuario aprueba un Action Proposal, el runtime debe despachar secuencialmente las skills correspondientes.
- **Verification**: Tests comprobando que una lista de intents desencadena llamadas a `executeSkill` en orden.

### Bloque B: UI Conversacional Rica

#### [L2] T-6B.1: Componente ActionProposalCard
- **File**: `apps/web/src/components/chat/ActionProposalCard.tsx`
- **Descripción**: Un componente de Shadcn que recibe el JSON del Blueprint y lo renderiza de manera bonita (íconos, lista de pasos a ejecutar) con botones de "Aprobar" o "Rechazar".
- **Verification**: Renderiza correctamente en aislamiento.

#### [L2] T-6B.2: Modificar Chat Interface
- **File**: `apps/web/src/components/chat/chat-interface.tsx`
- **Descripción**: Parsear los mensajes del bot. Si el texto contiene un bloque estructurado (`<action-proposal>...</action-proposal>`), parsear el JSON e inyectar el `ActionProposalCard`.
- **Verification**: Al presionar "Aprobar", enviar una señal al backend (`/api/chat`) para que comience la ejecución multi-step.

### Bloque C: Integración Final

#### [L3] T-6C.1: Ajustes en el SOUL y System Prompt
- **File**: `assets/agent/SOUL.md` (o donde se inyecte el prompt)
- **Descripción**: Entrenar al agente (vía prompt) para que NUNCA ejecute operaciones de setup complejas sin antes llamar a `plan_architecture` y devolver el `<action-proposal>`.
- **Verification**: Al pedir un setup complejo, el agente primero usa la tool `plan_architecture` y luego emite el proposal en texto.
