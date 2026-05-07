# Inteligencia GHL: Manifiesto de Visión Agéntica (v1.0)

> **Contexto para Opus / Razonamiento Superior:** Este documento define el alma del proyecto. No estamos construyendo un bot de comandos, sino un **Ecosistema de Inteligencia CRM** que aprende, enseña y escala.

## 1. El Estado del Arte (Donde estamos)
Hemos consolidado un Monorepo con:
- **Runtime Híbrido**: Gemini 1.5/2.0 con 88 herramientas reales de GoHighLevel.
- **Multi-Tenancy Nativo**: Aislamiento total por `locationId` y credenciales privadas por usuario.
- **Cerebro (RAG)**: Loop de aprendizaje que inyecta "Lecciones Aprendidas" en tiempo real al chat.
- **Arquitectura UI**: Dashboard premium con Action Logs (transparencia total) y Quick Actions.

## 2. El Salto Lateral: "Agent-as-Teacher"
La mayoría de los agentes fallan porque son cajas negras. Nuestra ventaja competitiva es la **Tutoría Proactiva**:
- **Skill de Captura (Visual Mapping)**: El agente no solo crea un Pipeline, sino que mientras lo hace, captura la pantalla de GHL.
- **Propósito Dual**: 
  - **Ejecución**: El agente hace el trabajo.
  - **Contenido**: El agente genera un tutorial manual automático para el usuario final.
- **Personalización**: Al ver "cómo se hace", el usuario puede decir: "En este paso, quiero que el botón sea verde en vez de azul".

## 3. Micro-tareas Controladas (Estrategia de Entrenamiento)
En lugar de "Snapshots" gigantes, operamos por rebanadas:
1. **Mapeo**: Leer la cuenta y entender qué falta.
2. **Propuesta**: El agente propone un blueprint (ActionProposal).
3. **Ejecución con Captura**: El agente ejecuta paso a paso y genera el reporte visual.
4. **Refinamiento**: El humano valida las capturas y el agente guarda la lección en el Cerebro.

## 4. Desafío para el Pensamiento Lateral
¿Cómo podemos usar este "Ojo Agéntico" (capturas + logs) para:
- Detectar errores de UI en GHL antes de que el usuario los vea.
- Sugerir workflows basados en los "huecos" que el agente ve visualmente en la cuenta.
- Crear una "Academia Automática" que se actualiza sola cada vez que GHL cambia su interfaz.

---
*Este documento es la base para que el modelo Opus actúe como Arquitecto Jefe de AD Media Solution.*
