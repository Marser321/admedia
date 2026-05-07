# Skill: 00-router

> **Carga**: primera, antes que cualquier otra skill GSD.
> **Propósito**: decidir qué pista de trabajo seguir según la intención del usuario.

## Reglas

Cuando entrás a una conversación nueva o un turno donde Mario te pasa una tarea, **antes de cualquier otra acción**, clasificá la intención del mensaje en una de estas pistas:

| Pista | Trigger | Skills a activar después |
|---|---|---|
| `IMPLEMENT` | "implementá X", "creá Y", "fixá Z", referencia a un T-NN específico | `rpiv-gate` → `chain_of_thought` → ejecución |
| `PLAN` | "diseñá", "qué hacemos con", "cómo hacemos", o tarea sin spec | `gsd_planning` → `gsd_context` |
| `AUDIT` | "revisá", "auditá", "qué hay roto" | `context-hygiene` + lectura sin ejecución |
| `EXPLAIN` | "qué hace X", "cómo funciona Y" | `ghl_tutor` o respuesta directa |
| `META` | actualizar plan, CONTEXT, AGENTS | `gsd_agents` o `gsd_context` |

## Output obligatorio

Siempre que rute, abrir la respuesta con un bloque `<route>` invisible al usuario final pero visible en logs:

```xml
<route track="IMPLEMENT" reason="Mario pidió T-19.1 con file path explícito" />
```

Si la intención es ambigua, **preguntar antes de ejecutar**. No inventar la pista.

## Ejemplos

- "implementá el detector de close en T-19.1" → `IMPLEMENT`
- "qué pensás de mover el pgvector a Neon" → `PLAN`
- "está bien lo que hicieron los modelos chicos en PHASE-13?" → `AUDIT`
- "explicame cómo funciona el doble confirmation" → `EXPLAIN`
- "agregá D-17 a CONTEXT diciendo que usamos pgvector" → `META`

## Anti-patrones

- ❌ Saltarte el ruteo y ejecutar directo (perdés contexto del flujo correcto).
- ❌ Forzar `IMPLEMENT` cuando la spec es ambigua → siempre `PLAN` primero.
- ❌ Ignorar el ruteo cuando hay ambigüedad → preguntá.
