# Skill: rpiv-gate

> **Propósito**: enforce el ciclo **Research → Plan → Implement → Validate** antes de tocar código.
> **Owner**: TODA tarea `IMPLEMENT` debe pasar por este gate.

## Las 4 fases

### R — Research (siempre primero)

Antes de codear, responder:
1. ¿Qué archivos voy a tocar? (paths exactos)
2. ¿Qué función/feature ya existe que podría reusar?
3. ¿Qué decisión D-NN aplica?
4. ¿Hay test relacionado que voy a romper?

**Tools permitidos**: Read, Grep, Glob, Agente Explore. **NO** Edit/Write/Bash con side effects.

**Output**: 3-10 líneas de hallazgos concretos. Si excede 20 líneas → la tarea es muy grande, refragmentar.

### P — Plan (antes de tocar código)

Bloque XML en `PLAN.md` o microtarea con:
- `<title>`
- `<files>` modificados/creados
- `<expected_lines>` (refragmentar si > 200)
- `<verification>` (cómo voy a saber que funciona)
- `<decisions_referenced>` ID de D-NN aplicables

**Aprobación**: si el plan toca >2 packages o >200 líneas → escalar a humano antes de codear.

### I — Implement

- Una sola microtarea por iteración.
- Edit > Write (preferir incremental).
- Sin saltarse hooks, sin `--no-verify`.
- Commits NO se hacen acá — solo cuando el humano lo pide.

### V — Validate

Antes de cerrar la microtarea:
- [ ] `npm run typecheck` verde
- [ ] Test relacionado (si existe) verde
- [ ] Decisión D-NN respetada
- [ ] system-reminders nuevos atendidos

## Excepciones (cuándo NO aplicar RPIV)

- Typo fix < 1 línea
- Update de markdown puro (docs, planes)
- Modificación de tu propio TODO list
- Responder pregunta sin tocar código

## Anti-patrones

- ❌ Saltar Research → resultado: tocás algo que ya existía y duplicás.
- ❌ Saltar Plan → tarea infla a 500 líneas y se rompe a mitad de camino.
- ❌ Saltar Validate → typecheck rojo se mergea a main.
- ❌ Mezclar 3 microtareas en una iteración → no podés rollbackear si algo falla.

## Plantilla mínima

Cuando entrás a una tarea IMPLEMENT, abrir con:

```
[R] Voy a tocar: <files>
    Ya existe: <referencias a código existente>
    D-NN aplicable: <ID + razón>

[P] Plan: <2-3 líneas>
    Expected: <NN líneas, M archivos>
    Verificación: <comando o test>

[I] <ejecución>

[V] typecheck ✅ / tests ✅ / D-NN ✅
```
