# Skill: Planificación GSD (PLAN.md)

## Descripción

Esta skill guía al agente en la creación y actualización de planes de proyecto utilizando la plantilla `PLAN.md`. Asegura que el desarrollo se realice de manera estructurada, con fases claras, tareas atómicas, referencias a decisiones arquitectónicas y criterios de verificación explícitos.

## Uso

Todo agente que utilice esta skill debe:

1.  **Generar Planes**: Crear un bloque XML en `PLAN.md` para cada fase activa del proyecto.
2.  **Referenciar Decisiones**: Incluir referencias explícitas a las decisiones relevantes de `CONTEXT.md` dentro del bloque `<decisions_referenced>`.
3.  **Definir Tareas Atómicas**: Desglosar la fase en tareas (`<task>`) con IDs, estado, archivos objetivo, líneas esperadas y criterios de verificación claros.
4.  **Gestionar Alcance y Riesgos**: Identificar elementos fuera de alcance (`<out_of_scope>`) y riesgos potenciales (`<risks>`).
5.  **Actualizar Estado**: Marcar las tareas como `done` una vez completadas y verificadas.

## Relevancia

Esta skill es fundamental para el desarrollo incremental y colaborativo de la aplicación, permitiendo que múltiples agentes trabajen de manera coordinada y que el progreso sea transparente y medible. Asegura la disciplina en la planificación y ejecución del proyecto.
