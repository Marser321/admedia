# PHASE 08 — Arquitectura UI/UX y Ejecución Local

> **Estado**: 🟢 active  ·  **Predecesora**: Fase 7.  ·  **Sucesora**: TBD.

## Objetivo

Resolver conflictos de dependencias para permitir la ejecución local del proyecto y construir la arquitectura UI/UX para la herramienta interna. La interfaz debe priorizar la claridad, la transparencia de las acciones del agente (Action Logs) y la gestión del aprendizaje continuo (Cerebro/Ouroboros).

## Microtareas

### Bloque A: Estabilización
#### [L1] T-8A.1: Resolver Dependencias
- **Descripción**: Instalar `@auth/drizzle-adapter` y asegurar que `npm run dev --workspace=web` inicie correctamente.

### Bloque B: Reestructuración de UI Base
#### [L2] T-8B.1: Refactor Layout y Sidebar
- **File**: `apps/web/src/app/layout.tsx` y `apps/web/src/components/layout/Sidebar.tsx`
- **Descripción**: Crear un sidebar izquierdo de navegación para acceder a: Mentor GHL (Chat), Generador de Webs (Fase 7), Cerebro (Curación de lecciones) y Configuración.

### Bloque C: Transparencia (Action Logs)
#### [L2] T-8C.1: Action Logs en Chat
- **File**: `apps/web/src/components/chat/chat-interface.tsx`
- **Descripción**: Cuando el agente ejecuta una herramienta, la respuesta JSON (o el historial de llamadas si lo expondremos) debe renderizarse visualmente como un componente de "Consola", indicando a qué endpoint de GHL pegó y con qué parámetros.

### Bloque D: Cerebro / Ouroboros (Bandeja de Aprendizaje)
#### [L2] T-8D.1: Interfaz del Cerebro
- **File**: `apps/web/src/app/brain/page.tsx`
- **Descripción**: Una bandeja de entrada para revisar las "Lecciones Candidatas" generadas por el loop Ouroboros. Permitirá aprobar (escribir a markdown) o descartar lecciones.
