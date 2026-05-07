# Skill: Gestión de Contexto GSD (CONTEXT.md)

## Descripción

Esta skill instruye al agente sobre cómo registrar y gestionar las decisiones arquitectónicas del proyecto utilizando la plantilla `CONTEXT.md`. Asegura que todas las decisiones clave sean inmutables, trazables y accesibles para todos los agentes.

## Uso

Todo agente que utilice esta skill debe:

1.  **Registrar Decisiones**: Documentar cada decisión arquitectónica como un bloque `D-NN` dentro de la sección `<decisions>` de `CONTEXT.md`.
2.  **Mantener Inmutabilidad**: Si una decisión cambia, se debe registrar una nueva con un identificador nuevo y la vieja se marca como `superseded by D-NN`.
3.  **Seguir Convenciones**: Adherirse a las convenciones de identificador, fecha, estado y tag definidas en `CONTEXT.md`.

## Relevancia

Esta skill es vital para mantener la coherencia y la historia de las decisiones de diseño a lo largo del ciclo de vida del proyecto. Permite que los agentes comprendan el porqué de ciertas implementaciones y facilita la incorporación de nuevos miembros al equipo de desarrollo.
