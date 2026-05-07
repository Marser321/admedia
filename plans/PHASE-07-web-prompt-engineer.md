# PHASE 07 — Creador de Prompts para Webs GHL

> **Estado**: 🟢 active  ·  **Predecesora**: Fase 6.  ·  **Sucesora**: TBD.

## Objetivo

Desarrollar una herramienta web especializada (Prompt Engineer) que ayude a los usuarios a generar los prompts perfectos (optimizados 80/20) para el creador de sitios web por IA nativo de GoHighLevel.

La herramienta consistirá en una interfaz de doble panel donde el usuario es entrevistado por un agente a la izquierda, y a la derecha se va pre-visualizando el "Mega-Prompt" resultante que luego podrá copiar y pegar en GHL.

## Microtareas

### Bloque A: Cerebro del Agente Especializado

#### [L2] T-7A.1: Crear `WEB_PROMPT_ENGINEER.md`
- **File**: `assets/agent/WEB_PROMPT_ENGINEER.md`
- **Descripción**: Prompt de sistema para este agente. Debe indicarle que actúe como un entrevistador. Debe hacer máximo 3 o 4 preguntas (nicho, objetivo, paleta de colores/vibe, oferta principal). Una vez recolectada la info, debe estructurar su respuesta con un bloque especial `<mega-prompt>` que contenga la orden hiper-optimizada para la IA de GHL.
- **Verification**: El prompt debe ser capaz de extraer contexto y generar una salida predecible.

#### [L2] T-7A.2: Endpoint de API Específico
- **File**: `apps/web/src/app/api/web-builder/chat/route.ts`
- **Descripción**: Un endpoint similar a `/api/chat`, pero que carga el `WEB_PROMPT_ENGINEER.md` en lugar de `SOUL.md`. Debe mantener el estado de la conversación de forma independiente.
- **Verification**: Responder con 200 OK y retornar el mensaje generado por el LLM.

### Bloque B: UI Conversacional (Split Panel)

#### [L2] T-7B.1: Crear la Ruta Principal
- **File**: `apps/web/src/app/tools/web-builder/page.tsx`
- **Descripción**: La página base (`/tools/web-builder`). Debe contener el layout general, título de la herramienta y envolver el componente de lógica.

#### [L2] T-7B.2: Desarrollar Componente Split Panel
- **File**: `apps/web/src/components/web-builder/SplitPanel.tsx` (o integrado en la page)
- **Descripción**: Una interfaz de usuario dividida. 
  - Panel Izquierdo: Un clon simplificado del chat, conectado a `/api/web-builder/chat`.
  - Panel Derecho: Un recuadro oscuro estilo "Code Editor" que extrae el contenido que el bot envíe dentro de `<mega-prompt>...</mega-prompt>`. Debe tener un botón de "Copiar al Portapapeles" bien visible.
- **Verification**: Cuando el bot emite el tag `<mega-prompt>`, el texto dentro NO debe mostrarse en la burbuja de chat, sino inyectarse en el panel derecho.
