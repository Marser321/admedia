# CONVENTIONS — Cómo escribir y delegar microtareas

> Este archivo define el **formato único** de las microtareas en cada `PHASE-NN-*.md` y la **clasificación L1/L2/L3** que decide qué modelo las ejecuta.
> Si vas a contribuir un plan, una microtarea, o vas a ejecutar una, leé esto antes.

---

## 1 · Niveles de complejidad

Cada microtarea lleva un nivel: `[L1]`, `[L2]` o `[L3]`. La clasificación es **operativa**, no jerárquica — un L3 no es "mejor" que un L1, es **más caro y más lento**, así que no se debe usar para algo que un L1 resuelve igual.

### L1 — Mecánica (Haiku / Sonnet pequeño)

**Cuándo**: la solución está completamente determinada por una plantilla, una migración 1:1, o reglas explícitas.

**Características**:
- Hay un archivo o función equivalente que se puede usar como modelo.
- No requiere decisiones de diseño.
- El criterio de aceptación es binario y verificable mecánicamente.
- Volumen típico: < 100 líneas, 1 archivo.

**Ejemplos canónicos en este repo**:
- Migrar una función GHL del monolito original (`OPENGRAVITY/gravity-server.js`) a una skill nueva siguiendo la plantilla `packages/core/src/skills/ghl/_template.ts`.
- Generar un schema zod a partir de un JSON Schema existente.
- Escribir un test unitario que sigue el mismo patrón que tests adyacentes.
- Renombrar imports tras un movimiento de archivo.
- Agregar JSDoc a funciones públicas no documentadas.

**Cómo asignar a un modelo L1**: dale el archivo de plantilla, el archivo origen, y el criterio de aceptación. No le pidas que decida nada.

### L2 — Lógica de negocio acotada (Sonnet)

**Cuándo**: la tarea requiere decidir entre 2-3 alternativas locales pero el alcance está bien delimitado por un archivo o un módulo.

**Características**:
- Hay convenciones del repo que aplicar (zod, doble confirmación, naming).
- Requiere entender un fragmento del dominio (un endpoint GHL, un flujo de UI).
- Puede tocar 1-3 archivos relacionados.
- Volumen típico: 100-300 líneas.

**Ejemplos canónicos en este repo**:
- Implementar una skill GHL completa (con schema zod, validación de scope, doble confirmación, tests E2E).
- Diseñar un endpoint API Next.js que expone una skill al frontend.
- Construir un componente React de chat con preview de cambios GHL.
- Escribir una migración SQL (Postgres) para una nueva tabla.

**Cómo asignar a un modelo L2**: dale el plan de la fase activa + los archivos a tocar + ejemplos de skills/componentes ya implementados como referencia.

### L3 — Arquitectura y decisiones transversales (Opus)

**Cuándo**: la tarea cambia contratos entre módulos, define seguridad/aislamiento, o resuelve un bug que cruza el runtime/agente.

**Características**:
- Afecta múltiples packages o decide algo que se va a propagar.
- Requiere balancear trade-offs.
- Probablemente termina con una nueva decisión `D-NN` en `CONTEXT.md`.
- Volumen típico: variable; lo crítico es el impacto, no las líneas.

**Ejemplos canónicos en este repo**:
- Diseñar la interfaz `Skill` y el `SkillsRegistry` (ya hecho — ejemplo de L3).
- Definir el modelo de aislamiento multi-tenant (cómo el `locationId` viaja por todas las llamadas).
- Diseñar el flujo de captura, aprobación e indexación de lecciones (Fase 3).
- Decidir el formato YAML de los Snapshots por rubro y su mecanismo de aplicación.
- Resolver un bug del runtime de Gemini con function calling.

**Cómo asignar a un modelo L3**: dale contexto completo (decisiones existentes, plan de fase, archivos relevantes) y dejalo decidir el approach. No predefinas la solución.

### Reglas duras de clasificación

- Si una microtarea **podría ser L2 o L3**, marcarla L3. Es más barato bajarla que descubrir tarde que faltó arquitectura.
- Si una microtarea **podría ser L1 o L2**, marcarla L2 si toca código que viaja a producción. L1 sólo para cosas verdaderamente mecánicas.
- **Ningún modelo L1 escribe `Skill.execute`** sin que un L2 o L3 haya escrito antes la plantilla de referencia.
- **Ningún modelo L1 o L2 modifica `CONTEXT.md`**. Las decisiones D-NN las escribe humano + L3.

---

## 2 · Formato de microtarea

Cada microtarea en un `PHASE-NN-*.md` sigue este formato exacto:

````markdown
### T-X · [Lk] Título imperativo corto

**Contexto** (1-2 líneas): por qué existe esta tarea, qué problema resuelve.

**Archivos** (lista exacta — sin globs):
- `ruta/al/archivo.ts` (crear | modificar)
- `ruta/al/otro.ts` (modificar)

**Dependencias** (otras tareas que deben estar `done`):
- T-Y, T-Z

**Plantillas / referencias** (qué leer antes):
- `path/to/example.ts` — patrón a copiar
- `OPENGRAVITY/gravity-server.js:123-150` — código origen si es migración

**Implementación** (pasos numerados, lo más concreto posible):
1. Paso 1.
2. Paso 2.
3. Paso 3.

**Criterio de aceptación** (verificable, binario):
- [ ] `npm run typecheck` verde.
- [ ] Test `archivo.test.ts` pasa.
- [ ] Comportamiento manual: X devuelve Y.

**Out of scope** (qué NO hacer en esta tarea):
- No tocar ruta/no/relacionada.

**Comando de verificación** (literal, copiable):
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/X.test.ts
```
````

### Reglas del formato

- **Imperativo en el título**: "Implementar custom_fields skill", no "Implementación de…".
- **Archivos exactos**: nada de "el archivo de skills" — siempre la ruta absoluta dentro del repo.
- **Plantillas obligatorias para L1**: si no hay plantilla a copiar, la tarea no es L1.
- **Criterio de aceptación binario**: cada item debe ser verificable con un comando o una observación clara.
- **Comando de verificación copiable**: para que cualquier modelo pueda validar sin pensar.

---

## 3 · Estados de microtarea

Cuatro estados posibles, en orden:

- `pending` — lista, esperando ejecutor.
- `in_progress` — alguien la tomó. **Sólo una `in_progress` por tarea.**
- `blocked` — falló criterio o apareció dependencia oculta. Requiere intervención humana o L3.
- `done` — todos los criterios de aceptación verdes.

El estado vive en el bloque XML de `PLAN.md` activo (ver formato GSD existente).

---

## 4 · Cómo se cierra una microtarea

1. Ejecutar el comando de verificación. Capturar salida.
2. Si verde → marcar `done` en `PLAN.md` + dejar nota corta en commit message.
3. Si rojo → arreglar y repetir. Si fallaste 3 veces, marcar `blocked` y escalar.
4. **Nunca** marcar `done` con tests rojos, "skipped", o "lo arreglamos después".

---

## 5 · Comunicación entre niveles

Cuando un L1 o L2 encuentra algo que excede su nivel:

```
Esta tarea T-7 fue marcada [L1] pero requiere decidir entre 2 estructuras
de datos (A vs B). Eso es L3. Marcando como `blocked`. 
Necesito que un L3 elija entre:
  A) ... (pros/cons)
  B) ... (pros/cons)
```

Cuando un L3 termina algo y deja microtareas para L1/L2:

```
T-7 done. Diseño de la skill base listo en `_template.ts`.
Genero las siguientes microtareas L1 para migrar las skills concretas:
  T-7.1 [L1] Migrar custom_fields siguiendo _template.ts
  T-7.2 [L1] Migrar calendars siguiendo _template.ts
  ...
```

---

## 6 · Anti-patrones (no hacer)

- ❌ "Implementar el sistema de skills" sin desglosar — eso no es una microtarea, es una fase.
- ❌ Plantillas vagas: "seguir las convenciones del repo" sin link a un ejemplo concreto.
- ❌ Criterios de aceptación de proceso: "el código se ve limpio" no es verificable.
- ❌ Refragmentar microtareas en plena ejecución sin pasar por planificación. Si descubrís que T-7 es en realidad 5 cosas, marcalo `blocked` y llevalo de vuelta al plan.
- ❌ Asignar a un modelo el plan completo de una fase. Las fases las orquesta humano + L3.

---

## 7 · Plantilla copiable de microtarea

Cuando agregues una microtarea nueva, copiá esto:

````markdown
### T-X · [Lk] [Título imperativo]

**Contexto**: [Por qué existe.]

**Archivos**:
- `[ruta]` ([crear|modificar])

**Dependencias**: [T-Y o "ninguna"]

**Plantillas / referencias**:
- `[path]` — [qué patrón]

**Implementación**:
1. [Paso 1]
2. [Paso 2]

**Criterio de aceptación**:
- [ ] [Check 1]
- [ ] [Check 2]

**Out of scope**:
- [Qué no hacer]

**Comando de verificación**:
```bash
[comando exacto]
```
````
