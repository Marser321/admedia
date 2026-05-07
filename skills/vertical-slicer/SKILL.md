# Skill: vertical-slicer

> **Propósito**: descomponer features grandes en slices verticales que entreguen valor end-to-end.
> **Trigger**: cuando una tarea propuesta cruza > 2 packages o supera 200 líneas.

## Principio

Una **slice vertical** atraviesa todas las capas necesarias (DB → backend → API → UI) pero hace **una sola cosa pequeña**. Es preferible a una slice horizontal (todo el schema, después todo el backend, después toda la UI), porque cada slice es deployable y testeable solo.

## Cuándo aplicar

| Tamaño tarea | Acción |
|---|---|
| < 50 líneas, 1 archivo | Ejecutar directo (no slicing) |
| 50-200 líneas, 1-2 archivos | Una sola microtarea L1/L2 |
| > 200 líneas o > 2 packages | **Slicear obligatoriamente** |
| Cruza DB + backend + UI + tests | Slicear en 3-5 microtareas |

## Cómo slicear (proceso)

1. **Listar el resultado final**: ¿qué tiene que estar funcionando al cerrar la feature?
2. **Identificar el camino crítico**: data flow desde input usuario hasta efecto en DB.
3. **Cortar en happy paths mínimos**:
   - Slice 1: schema DB + 1 endpoint que devuelve mock data → UI placeholder
   - Slice 2: endpoint con lógica real → UI consume datos reales
   - Slice 3: validación + error handling
   - Slice 4: tests + edge cases
4. **Verificar**: cada slice independientemente debe poder mergear sin romper main.

## Reglas duras

- **Cada slice ≤ 200 líneas**.
- **Cada slice toca ≤ 2 archivos críticos** (puede tocar más auxiliares como tests, types).
- **Cada slice tiene su propia verification**: comando + output esperado.
- **No empezar slice N+1 hasta que slice N esté `done`**.

## Ejemplo (descomposición de PHASE-19 Auto-Lesson Loop)

❌ MAL (horizontal):
- Slice 1: todo el schema DB
- Slice 2: todo el backend
- Slice 3: toda la UI

✅ BIEN (vertical):
- T-19.5 [L1]: schema mínimo (solo `closedAt`, `closeReason`) → migración aplicada
- T-19.6 [L1]: helper Gemini reusable
- T-19.1 [L2]: detector con tests fixtures (función pura)
- T-19.2 [L2]: cron endpoint que usa detector + extract → marca conversation
- T-19.3 [L2]: UI muestra badge + endpoint feedback
- T-19.4 [L2]: métricas de precisión

Cada slice agrega valor visible. Si paramos después de T-19.2, ya hay auto-extracción funcional (sin UI fancy todavía). Después se puede iterar.

## Anti-patrones

- ❌ Slice horizontal: hacer todo el schema sin endpoints → semanas sin nada usable.
- ❌ Slice gigante: 500 líneas en un solo PR → review imposible, rollback tampoco.
- ❌ Saltar verification entre slices → bug en slice 1 se descubre en slice 4.
- ❌ Mergear slices que no compilan independientemente.

## Output cuando aplicás

Cuando recibís tarea grande, devolver primero un **slicing plan**:

```md
## Slicing de "<feature>"

| ID | Slice | Files | Lines | Verification |
|---|---|---|---|---|
| T-X.1 | Schema | schema.ts | 30 | npm run db:push verde |
| T-X.2 | Helper | helper.ts | 50 | unit test |
| T-X.3 | Endpoint | route.ts | 80 | curl + JSON shape |
| T-X.4 | UI | page.tsx | 100 | render + click flow |
```

Pedir aprobación antes de empezar slice 1.
