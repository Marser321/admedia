# Skill: context-hygiene

> **Propósito**: mantener el contexto del LLM limpio y no contaminado durante sesiones largas.

## Reglas

### 1. No re-leer archivos si ya tenés su contenido en contexto

Antes de invocar Read sobre un path, scaneá los últimos N tool results. Si el archivo ya fue leído **y no fue modificado por nadie en este turno**, usá el contenido del contexto. Re-leer solo si:
- Hay un `system-reminder` que dice "X fue modificado".
- Pasaron > 30 turnos desde la última lectura.
- Vas a hacer un Edit y querés validar que no cambió.

### 2. Cuando un agente Explore vuelve con resumen, NO re-explorar

El reporte del Agente Explore es la fuente de verdad para esa búsqueda. Si necesitás un detalle adicional, leé directamente ese archivo, no relances el agente.

### 3. Limpieza de TODOs

- Marcá `done` inmediatamente al terminar una tarea (no acumular).
- Si una TODO está en `in_progress` > 3 turnos sin movimiento → reevaluar (probablemente está bloqueada).
- Cuando agregás TODOs nuevas, eliminá las stale primero.

### 4. system-reminders sobre archivos modificados

Cuando aparezca un `Note: X was modified...`:
- **NO ignorar** — siempre leer el cambio para entender estado actual.
- **NO revertir** — el cambio es intencional.
- Adaptar el plan si el cambio toca lo que ibas a hacer.

### 5. Compaction signals

Si la conversación está cerca del límite de contexto:
- Priorizar tools de un solo paso (Edit > Read repetitivo).
- Delegar exploración a Agente Explore (mueve el peso a otro contexto).
- Cerrar TODOs antes de empezar nuevas.

## Anti-patrones

- ❌ Re-leer el mismo archivo 5 veces en una sesión.
- ❌ Lanzar 3 agentes para la misma búsqueda.
- ❌ Acumular 20 TODOs sin cerrar las primeras.
- ❌ Ignorar system-reminders de archivos modificados.
