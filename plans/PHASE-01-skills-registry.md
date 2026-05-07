# PHASE 01 — Skills Registry + cierre de gap GHL

> **Estado**: 🟢 activa  ·  **Owner**: Mario  ·  **Started**: 2026-05-04
> **Predecesora**: Fase 0 cerrada (monorepo, refactor, paridad bot Telegram).
> **Sucesora**: Fase 2 — Web app + auth multi-rol.

## Objetivo

Convertir el **TOOL_FUNCTIONS** legacy (52 funciones GHL hardcodeadas en [packages/core/src/ghl/tools.ts](../packages/core/src/ghl/tools.ts)) en un **Skills Registry** modular donde cada función nueva GHL se registra con: schema zod, scopes requeridos, rol requerido, flag de doble confirmación, y test E2E.

Al cerrar Fase 1, agregar una nueva capacidad GHL al agente debe ser un PR de un solo archivo (la skill nueva), sin tocar el runtime.

## Decisiones referenciadas

- `D-01` Stack Node.js/TypeScript del monorepo.
- `D-02` `mcp_config.json` como fuente de capacidades GHL (se extiende).
- `D-03` Chain of Thought + Doble Confirmación enforcadas vía `Skill.confirmBeforeWrite`.
- `D-AUD` Multi-rol: `requiredRole: "internal" | "client" | "any"` por skill.
- `D-05` GSD: cierre con bloque XML actualizado y verificación E2E.

## Resultado esperado al cerrar

1. **Plantilla canónica** [`packages/core/src/skills/ghl/_template.ts`](../packages/core/src/skills/ghl/_template.ts) que cualquier L1 puede copiar para crear una skill nueva.
2. **6 skills GHL nuevas** registradas y testeadas (`custom_fields`, `knowledge_bases`, `calendars`, `pipelines`, `tags`, `forms`).
3. **Runtime migrado**: el `AgentRuntime` lee del `SkillsRegistry` y expone automáticamente las declarations a Gemini.
4. **`TOOL_FUNCTIONS` legacy** marcado deprecated pero funcional como fallback durante la transición.
5. **`mcp_config.json` extendido** con los nuevos scopes.
6. **Doc del modelo de datos** rubro → automatizaciones publicada en [docs/data_model_automatizaciones.md](../docs/data_model_automatizaciones.md).

## Verificación E2E global de la fase

Desde Telegram (con `.env` real):

```
> creá un custom field 'Tipo de Trámite' tipo dropdown con valores Visa, Pasaporte, Ciudadanía
```

El bot debe:
1. Pedir confirmación textual (preview del payload).
2. Al recibir "sí", crear el custom field en la sub-cuenta.
3. Reportar éxito y agregar Tip Ouroboros.
4. El custom field aparece en el panel GHL.

---

## Microtareas

> Formato definido en [CONVENTIONS.md §2](CONVENTIONS.md#2--formato-de-microtarea).
> Niveles definidos en [CONVENTIONS.md §1](CONVENTIONS.md#1--niveles-de-complejidad).

### Bloque A — Diseño y plantillas (L3, hacer primero)

Estas tareas las ejecuta el modelo grande (Opus) o el humano. Son los **cimientos** que las microtareas L1/L2 después copian. Ejecutar **en orden**.

---

### T-1 · [L3] Diseñar el modelo de datos rubro → automatizaciones

**Contexto**: Antes de implementar skills hay que decidir qué entidades modela el sistema. Sin esto, las skills se diseñan inconsistentes y los Snapshots de Fase 4 no encastran.

**Archivos**:
- `app_inteligencia/docs/data_model_automatizaciones.md` (crear)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- [arquitectura_app_inteligencia.md §4.2](../../arquitectura_app_inteligencia.md) — flujo "Creación de Snapshot" (ejemplo migratorio).
- [Integración IA Externa con GoHighLevel.md](../../Integración%20IA%20Externa%20con%20GoHighLevel.md) — sección Snapshots por rubro.

**Implementación**:
1. Definir las entidades: `Rubro`, `Automatización`, `CustomField`, `KnowledgeBase`, `Pipeline`, `Workflow`, `Form`, `Snapshot`.
2. Documentar relaciones (un Rubro tiene N Automatizaciones; una Automatización tiene N CustomFields; un Snapshot empaqueta todo lo anterior).
3. Incluir 1 ejemplo completo: rubro "trámites migratorios" con sus custom fields, pipeline (Lead → Documentación → Visa enviada → Cerrado), workflow de seguimiento de documentos, KB inicial.
4. Decidir y documentar cómo se serializa un Snapshot (YAML vs JSON) — adelantar decisión D-NN para Fase 4.

**Criterio de aceptación**:
- [ ] Documento existe y describe las 8 entidades.
- [ ] Relaciones explícitas (diagrama ASCII o tabla).
- [ ] Al menos 1 rubro completo de ejemplo.
- [ ] Decisión de formato Snapshot anotada (con justificación).

**Out of scope**: implementar el código. Esto es 100% documentación.

**Comando de verificación**:
```bash
test -f "app_inteligencia/docs/data_model_automatizaciones.md" && wc -l "app_inteligencia/docs/data_model_automatizaciones.md"
```

---

### T-2 · [L3] Diseñar la plantilla canónica `_template.ts` para skills GHL

**Contexto**: La plantilla decide la forma de **todas** las skills futuras. Si está mal, todo el Bloque C (L1) sale mal. Es la pieza más crítica de la fase.

**Archivos**:
- `app_inteligencia/packages/core/src/skills/ghl/_template.ts` (crear)
- `app_inteligencia/packages/core/src/skills/ghl/__tests__/_template.test.ts` (crear)
- `app_inteligencia/packages/core/src/skills/registry.ts` (crear, factory + helpers)

**Dependencias**: T-1 (para alinear naming con el modelo de datos).

**Plantillas / referencias**:
- [packages/core/src/skills/types.ts](../packages/core/src/skills/types.ts) — interfaz `Skill` ya definida.
- [OPENGRAVITY/gravity-server.js:84-106](../../OPENGRAVITY/gravity-server.js) — funciones de contactos como referencia del comportamiento.

**Implementación**:
1. Crear `_template.ts` con un `exampleSkill: Skill` ficticio que muestre:
   - Cómo declarar `inputSchema` con zod.
   - Cómo derivar el JSON Schema para Gemini desde el zod (ver `zod-to-json-schema` o equivalente).
   - Cómo manejar `confirmBeforeWrite: true` (devolver `pendingConfirmation` la primera vez, ejecutar la segunda).
   - Cómo validar `ctx.locationId` antes de llamar GHL.
   - Cómo manejar errores GHL (timeout, 4xx, 5xx).
2. Documentar con JSDoc cada decisión de diseño dentro del archivo (es la referencia eterna).
3. Crear `registry.ts` con `createSkillsRegistry()` que devuelve un `SkillsRegistry` con métodos: `register`, `get`, `list`, `filterByRole`, `toGeminiDeclarations()` (genera el array de function declarations).
4. Test del template: instanciar la skill, ejecutar con input válido (mock GHL), verificar `pendingConfirmation`. Re-ejecutar con confirmación, verificar resultado.

**Criterio de aceptación**:
- [ ] `npm run typecheck` verde.
- [ ] Test `_template.test.ts` pasa con mocks (no toca GHL real).
- [ ] El JSDoc del archivo cubre: schema, confirm flow, error handling, multi-tenant.
- [ ] `SkillsRegistry.toGeminiDeclarations()` devuelve un array con la misma forma que `ghlFunctionDeclarations` actual.

**Out of scope**: implementar skills concretas. Sólo plantilla y registry.

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/_template.test.ts
```

---

### T-3 · [L3] Migrar runtime para consumir SkillsRegistry

**Contexto**: Hoy el runtime ([packages/core/src/agent/runtime.ts](../packages/core/src/agent/runtime.ts)) lee de `TOOL_FUNCTIONS` (mapa snake_case → fn) y `ghlFunctionDeclarations` (array hardcodeado). Hay que invertir: el registry es la fuente, todo lo demás se deriva.

**Archivos**:
- `app_inteligencia/packages/core/src/agent/runtime.ts` (modificar)
- `app_inteligencia/packages/core/src/skills/legacy_bridge.ts` (crear — wrap TOOL_FUNCTIONS como skills sin tests por ahora, marca de transición)
- `app_inteligencia/packages/core/src/index.ts` (modificar — exportar registry)

**Dependencias**: T-2.

**Plantillas / referencias**:
- [packages/core/src/agent/runtime.ts](../packages/core/src/agent/runtime.ts) — implementación actual.

**Implementación**:
1. Cambiar `AgentRuntimeOptions` para aceptar `skillsRegistry: SkillsRegistry` (en lugar de — o además de — los exports legacy).
2. Reemplazar la línea `tools: ghlFunctionDeclarations` por `tools: skillsRegistry.toGeminiDeclarations()`.
3. Reemplazar `TOOL_FUNCTIONS[fnName]` por `skillsRegistry.get(fnName)` y adaptar el flujo a `Skill.execute(ctx, input, deps)`.
4. Implementar el manejo de `pendingConfirmation`: si la skill devuelve uno, el runtime lo expone al modelo como respuesta (sin ejecutar) y guarda el payload pendiente en el contexto de chat para una segunda invocación.
5. En `legacy_bridge.ts`: para cada entrada de `TOOL_FUNCTIONS` que aún no tenga su Skill, generar una `Skill` mínima sin schema estricto (placeholder) que llama la fn legacy. Esto permite migración gradual sin romper paridad.
6. Inicializar el registry al arrancar: primero se registran las skills nuevas (de Bloque B y C), después el `legacy_bridge` llena los huecos.

**Criterio de aceptación**:
- [ ] `npm run typecheck` verde.
- [ ] El bot Telegram arranca y mantiene paridad funcional con OPENGRAVITY (smoke test con `.env` real).
- [ ] `skillsRegistry.list().length >= 52` (todas las funciones legacy + las nuevas siguen exponiéndose).
- [ ] `runtime` jamás referencia `TOOL_FUNCTIONS` directamente — solo via registry.

**Out of scope**: tests E2E exhaustivos del runtime (ya cubiertos por paridad). No migrar todavía las funciones legacy individuales — eso es Bloque C.

**Comando de verificación**:
```bash
cd app_inteligencia && npm run typecheck && echo "Manual: arrancar bot y enviar 'lista mis contactos' → debe funcionar igual que antes."
```

---

### Bloque B — Skills críticas (L2, hacer segundo)

Tres skills concretas que sirven como **validación del template** y son las más usadas. Las hace un L2 (Sonnet).

---

### T-4 · [L2] Implementar skill `custom_fields` (CRUD completo)

**Contexto**: Custom Fields es la skill más crítica para configurar CRMs por rubro — toda automatización empieza por preguntar qué campos custom necesita. Es la primera validación del template.

**Archivos**:
- `app_inteligencia/packages/core/src/skills/ghl/custom_fields.ts` (crear)
- `app_inteligencia/packages/core/src/skills/ghl/__tests__/custom_fields.test.ts` (crear)
- `app_inteligencia/packages/core/src/skills/index.ts` (modificar — exportar la skill)

**Dependencias**: T-2 (plantilla), T-3 (registry conectado al runtime).

**Plantillas / referencias**:
- [packages/core/src/skills/ghl/_template.ts](../packages/core/src/skills/ghl/_template.ts) — plantilla a seguir.
- [OPENGRAVITY/gravity-server.js:199-204](../../OPENGRAVITY/gravity-server.js) — `getCustomFields` y `updateContactField` actuales.
- GHL API docs: `GET /locations/{locationId}/customFields`, `POST /locations/{locationId}/customFields`, `PUT`, `DELETE`.

**Implementación**:
1. Definir 4 sub-skills (o una skill con discriminated union de operaciones — decidir según el template):
   - `list_custom_fields` — lectura, sin confirmación.
   - `create_custom_field` — escritura, con confirmación.
   - `update_custom_field` — escritura, con confirmación.
   - `delete_custom_field` — escritura destructiva, con confirmación + warning explícito.
2. Schemas zod para cada input (nombre, tipo: `TEXT|NUMBER|DATE|DROPDOWN|RADIO|CHECKBOX`, valores si aplica, posición, etc.).
3. Validar `ctx.locationId` y `ctx.role` (clientes pueden listar y editar, solo internal puede crear/eliminar).
4. Tests con mocks: cada operación con happy path + 1 error path (e.g. tipo inválido).

**Criterio de aceptación**:
- [ ] `npm run typecheck` verde.
- [ ] `__tests__/custom_fields.test.ts` pasa (usa mock del cliente GHL — no toca red).
- [ ] Las 4 sub-skills se registran en el registry y aparecen en `toGeminiDeclarations()`.
- [ ] Cliente con rol `client` que intenta `delete_custom_field` recibe error de permisos antes de tocar GHL.

**Out of scope**: validar valores específicos de dropdown (puede venir después). No tocar `updateContactField` legacy — lo migra T-9 con un patrón diferente (escribe valor en un contacto, no maneja el field en sí).

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/custom_fields.test.ts
```

---

### T-5 · [L2] Implementar skill `knowledge_bases` (CRUD + actualización de contenido)

**Contexto**: GHL tiene knowledge bases nativas que se conectan a chatbots. Para los Snapshots por rubro necesitamos crear y poblar KBs programáticamente.

**Archivos**:
- `app_inteligencia/packages/core/src/skills/ghl/knowledge_bases.ts` (crear)
- `app_inteligencia/packages/core/src/skills/ghl/__tests__/knowledge_bases.test.ts` (crear)
- `app_inteligencia/packages/core/src/skills/index.ts` (modificar)

**Dependencias**: T-2, T-3, T-4 (consolida el patrón).

**Plantillas / referencias**:
- [packages/core/src/skills/ghl/_template.ts](../packages/core/src/skills/ghl/_template.ts).
- [packages/core/src/skills/ghl/custom_fields.ts](../packages/core/src/skills/ghl/custom_fields.ts) — referencia del estilo.
- GHL API docs: endpoints de Knowledge Bases (verificar disponibilidad — si no expone CRUD completo, documentar gap como nueva D-NN).

**Implementación**:
1. Sub-skills: `list_kb`, `create_kb`, `add_kb_document`, `update_kb_document`, `delete_kb_document`.
2. Si la API GHL no expone alguna operación, registrar la skill en modo "readonly" y documentar el gap.
3. Cada documento del KB es: `{ title, content (markdown), tags?: string[] }`.
4. Tests con mocks. Si hay un gap real, el test correspondiente queda `skip` con razón explícita y se documenta en `docs/ghl_api_gaps.md` (crear si no existe).

**Criterio de aceptación**:
- [ ] `npm run typecheck` verde.
- [ ] Tests pasan o están `skip` con justificación documentada.
- [ ] Skills registradas y visibles en `toGeminiDeclarations()`.
- [ ] Si hay gap, está documentado en `docs/ghl_api_gaps.md` con propuesta de workaround.

**Out of scope**: integración con embeddings/RAG (eso es Fase 3, que usa estas KBs como destino).

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/knowledge_bases.test.ts
```

---

### T-6 · [L2] Implementar skill `deploy_snapshot` (esqueleto firma + tests)

**Contexto**: Adelantar la firma de la skill de Snapshots (cuerpo real es Fase 4). Esto permite que Fase 1 cierre con el "esqueleto" del flujo end-to-end.

**Archivos**:
- `app_inteligencia/packages/core/src/skills/snapshots/deploy.ts` (crear)
- `app_inteligencia/packages/core/src/skills/snapshots/__tests__/deploy.test.ts` (crear)

**Dependencias**: T-2, T-3.

**Plantillas / referencias**:
- T-1 (decisión de formato YAML/JSON).
- [arquitectura_app_inteligencia.md](../../arquitectura_app_inteligencia.md) §4.2.

**Implementación**:
1. Skill `deploy_snapshot(name: string, locationId: string)` con `confirmBeforeWrite: true`.
2. En esta fase, el cuerpo: lee un YAML del catálogo (que aún no existe), lo valida con un schema zod, y devuelve el preview del plan de aplicación (NO ejecuta).
3. Crear 1 YAML stub: `app_inteligencia/packages/core/src/skills/snapshots/catalog/test.yaml` con 1 custom field y 1 tag, suficiente para test.
4. Tests: `deploy_snapshot('test', 'loc-fake')` devuelve un `pendingConfirmation` con el plan (no ejecuta nada).

**Criterio de aceptación**:
- [ ] Typecheck verde.
- [ ] Test pasa.
- [ ] Skill registrada con flag `confirmBeforeWrite: true`.
- [ ] El preview muestra exactamente qué va a crear (legible para humano).

**Out of scope**: ejecutar el YAML real (Fase 4). No llenar el catálogo con rubros reales todavía.

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/snapshots/__tests__/deploy.test.ts
```

---

### T-7 · [L2] Extender `mcp_config.json` con scopes nuevos

**Contexto**: El MCP de GHL declara scopes; las skills nuevas requieren scopes que el config legacy no incluye.

**Archivos**:
- `app_inteligencia/packages/core/src/ghl/mcp_config.json` (crear — copia extendida del legacy)
- `app_inteligencia/packages/core/src/ghl/load_mcp_config.ts` (crear — helper que el registry consulta)

**Dependencias**: T-2 (registry); idealmente después de T-4 y T-5 para saber qué scopes pedir.

**Plantillas / referencias**:
- [OPENGRAVITY/mcp_config.json](../../OPENGRAVITY/mcp_config.json) — base.

**Implementación**:
1. Copiar el `mcp_config.json` original como punto de partida.
2. Agregar bloques `tools` para: `customFields`, `calendars`, `knowledge-bases`, `pipelines`, `workflows`, `tags`, `forms`, `snapshots` con sus operaciones y `requiredScopes` correctos según GHL API docs.
3. `load_mcp_config.ts` exporta `loadMcpConfig(): McpConfig` (con validación zod del schema).
4. El `SkillsRegistry` valida que cada skill registrada tenga sus `requiredScopes` declarados en el config. Si falta, falla al arrancar.

**Criterio de aceptación**:
- [ ] Config nuevo cubre todas las skills L2 + L1 planeadas.
- [ ] `loadMcpConfig()` valida sin errores.
- [ ] El `OPENGRAVITY/mcp_config.json` original queda sin tocar.

**Out of scope**: instalar/configurar el servidor MCP real. Esto es solo el manifiesto.

**Comando de verificación**:
```bash
cd app_inteligencia && npx tsx -e "import('./packages/core/src/ghl/load_mcp_config.ts').then(m => console.log(JSON.stringify(m.loadMcpConfig(), null, 2).length))"
```

---

### Bloque C — Migración mecánica de skills GHL (L1, hacer al final)

Estas tareas las puede ejecutar un modelo pequeño (Haiku) **siguiendo la plantilla** de T-2. Son **independientes entre sí** y se pueden hacer en paralelo. Cada una toma una función legacy de [packages/core/src/ghl/tools.ts](../packages/core/src/ghl/tools.ts), la migra a una skill formal con tests.

> ⚠️ **Pre-requisito absoluto**: T-2, T-3, T-4 cerradas. Si la plantilla cambia después, hay que re-aplicar a todas las skills migradas — costo alto.

---

### T-8 · [L1] Migrar skill `calendars` siguiendo plantilla

**Archivos**:
- `app_inteligencia/packages/core/src/skills/ghl/calendars.ts` (crear)
- `app_inteligencia/packages/core/src/skills/ghl/__tests__/calendars.test.ts` (crear)

**Dependencias**: T-2, T-3, T-4.

**Plantillas / referencias**:
- [packages/core/src/skills/ghl/_template.ts](../packages/core/src/skills/ghl/_template.ts) — copiar estructura.
- [packages/core/src/skills/ghl/custom_fields.ts](../packages/core/src/skills/ghl/custom_fields.ts) — referencia de skill ya migrada.
- [packages/core/src/ghl/tools.ts](../packages/core/src/ghl/tools.ts) — funciones `getCalendars`, `getCalendarEvents`, `createAppointment`.

**Implementación**:
1. Crear sub-skills: `list_calendars`, `list_calendar_events`, `create_appointment`.
2. Reusar la lógica de las funciones existentes en `tools.ts` (no reinventar — copiar el body de la función dentro de `Skill.execute`).
3. `create_appointment` requiere `confirmBeforeWrite: true`.
4. Test E2E mockeado siguiendo el patrón de `custom_fields.test.ts`.

**Criterio de aceptación**:
- [ ] Typecheck verde.
- [ ] Tests pasan.
- [ ] Las 3 sub-skills aparecen en `registry.list()`.

**Out of scope**: cambiar comportamiento. Es migración 1:1.

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/calendars.test.ts
```

---

### T-9 · [L1] Migrar skill `pipelines` siguiendo plantilla

**Archivos**:
- `app_inteligencia/packages/core/src/skills/ghl/pipelines.ts` (crear)
- `app_inteligencia/packages/core/src/skills/ghl/__tests__/pipelines.test.ts` (crear)

**Dependencias**: T-2, T-3, T-4.

**Implementación**:
1. Sub-skills: `list_pipelines`, `search_opportunities`, `create_opportunity` (con confirm), `update_opportunity` (con confirm), `delete_opportunity` (con confirm + warning).
2. Reusar `tools.ts`: `getPipelines`, `searchOpportunities`, `createOpportunity`, `updateOpportunity`, `deleteOpportunity`.

**Criterio de aceptación**:
- [ ] Typecheck verde, tests pasan.
- [ ] Skills registradas.

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/pipelines.test.ts
```

---

### T-10 · [L1] Migrar skill `tags` siguiendo plantilla

**Archivos**:
- `app_inteligencia/packages/core/src/skills/ghl/tags.ts` (crear)
- `app_inteligencia/packages/core/src/skills/ghl/__tests__/tags.test.ts` (crear)

**Dependencias**: T-2, T-3, T-4.

**Implementación**:
1. Sub-skills: `list_tags`, `add_tags_to_contact`, `remove_tags_from_contact`.
2. Reusar `tools.ts`: `getTags`, `addContactTags`, `removeContactTags`.

**Criterio de aceptación**:
- [ ] Typecheck verde, tests pasan.

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/tags.test.ts
```

---

### T-11 · [L1] Migrar skill `forms` siguiendo plantilla

**Archivos**:
- `app_inteligencia/packages/core/src/skills/ghl/forms.ts` (crear)
- `app_inteligencia/packages/core/src/skills/ghl/__tests__/forms.test.ts` (crear)

**Dependencias**: T-2, T-3, T-4.

**Implementación**:
1. Sub-skill principal: `list_forms` (read-only en esta fase).
2. Si la API GHL expone creación programática de forms, agregar `create_form` con confirm. Si no, documentar gap en `docs/ghl_api_gaps.md`.

**Criterio de aceptación**:
- [ ] Typecheck verde, tests pasan o `skip` con justificación.

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/forms.test.ts
```

---

### T-12 · [L1] Migrar skill `triggers_workflows` siguiendo plantilla

**Archivos**:
- `app_inteligencia/packages/core/src/skills/ghl/workflows.ts` (crear)
- `app_inteligencia/packages/core/src/skills/ghl/__tests__/workflows.test.ts` (crear)

**Dependencias**: T-2, T-3, T-4.

**Implementación**:
1. Sub-skills: `list_workflows`, `add_contact_to_workflow` (confirm + warning fuerte), `remove_contact_from_workflow` (confirm).
2. Reusar `tools.ts`: `getWorkflows`, `addContactToWorkflow`, `removeContactFromWorkflow`.

**Criterio de aceptación**:
- [ ] Typecheck verde, tests pasan.

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/ghl/__tests__/workflows.test.ts
```

---

### T-13 · [L1] Generar declaration JSON Schema desde Skills (helper de registry)

**Contexto**: Hoy las declarations están hardcodeadas en [declarations.ts](../packages/core/src/ghl/declarations.ts). El registry debe derivar la lista automáticamente desde las skills registradas usando sus `inputSchema` zod.

**Archivos**:
- `app_inteligencia/packages/core/src/skills/zod_to_gemini.ts` (crear)
- `app_inteligencia/packages/core/src/skills/__tests__/zod_to_gemini.test.ts` (crear)

**Dependencias**: T-2.

**Plantillas / referencias**:
- Librería `zod-to-json-schema` (npm) — recomendada para esta conversión. Coordinar instalación con humano.
- Forma esperada: ver [packages/core/src/ghl/declarations.ts](../packages/core/src/ghl/declarations.ts) para el output target.

**Implementación**:
1. Función `skillToGeminiDeclaration(skill: Skill): FunctionDeclaration` que toma una skill y devuelve el formato Gemini.
2. Tests con 3 inputs zod distintos (string, object con required, array).

**Criterio de aceptación**:
- [ ] Typecheck verde, tests pasan.
- [ ] Output equivalente al de las declarations hardcodeadas para al menos 2 skills migradas.

**Comando de verificación**:
```bash
cd app_inteligencia && npx vitest run packages/core/src/skills/__tests__/zod_to_gemini.test.ts
```

---

### T-14 · [L1] Documentar inventario de skills migradas vs legacy

**Contexto**: Hay 52 funciones en `tools.ts`. Después de Bloque C, ~30 estarán migradas a skills. El equipo necesita saber qué falta.

**Archivos**:
- `app_inteligencia/docs/skills_migration_status.md` (crear)

**Dependencias**: T-8 a T-13 cerradas.

**Implementación**:
1. Tabla con columnas: función legacy | skill nueva | estado (`migrated` | `legacy_bridge` | `skip`) | nota.
2. 52 filas (una por cada `TOOL_FUNCTIONS`).

**Criterio de aceptación**:
- [ ] Documento existe.
- [ ] 52 filas presentes.
- [ ] Estados consistentes con el código real (verificable con `grep`).

**Out of scope**: migrar las que faltan. Esto es solo inventario.

**Comando de verificación**:
```bash
test -f "app_inteligencia/docs/skills_migration_status.md" && grep -c "^|" "app_inteligencia/docs/skills_migration_status.md"
```

---

### T-15 · [L1] Actualizar AGENTS.md raíz y plans/README.md con estado de Fase 1

**Contexto**: Cuando Fase 1 cierra, los punteros del repo deben apuntar a Fase 2 como activa.

**Archivos**:
- `AGENTS.md` (modificar)
- `app_inteligencia/plans/README.md` (modificar)
- `app_inteligencia/PLAN.md` (modificar — mover bloque Fase 1 a archivado, abrir Fase 2)

**Dependencias**: T-1 a T-14 cerradas.

**Implementación**:
1. Cambiar tabla de fases: Fase 1 → ✅ done, Fase 2 → 🟢 active.
2. Mover bloque XML de Fase 1 a "archivado" en `PLAN.md`, copiar el bloque inicial de Fase 2 desde `PHASE-02-web-app.md`.
3. Actualizar fechas y owner.

**Criterio de aceptación**:
- [ ] Las 3 ubicaciones reflejan que Fase 2 está activa.
- [ ] Diff es trivial (solo punteros de estado).

**Out of scope**: empezar Fase 2.

**Comando de verificación**:
```bash
grep -E "Fase 1.*done|Fase 2.*active" AGENTS.md app_inteligencia/plans/README.md
```

---

## Riesgos

| Riesgo | Mitigación |
|---|---|
| La plantilla `_template.ts` (T-2) sale mal y todas las L1 hay que rehacerlas | T-2 lo escribe Opus, valida con T-4 (custom_fields) **antes** de soltar Bloque C. Si T-4 obliga a cambiar la plantilla, fixearla y comunicar a Bloque C antes de empezar. |
| GHL API no expone CRUD completo de KB / forms / workflows | Documentar gaps en `docs/ghl_api_gaps.md`, marcar tests como `skip` con razón, escalar a humano para decidir workaround (webhook + Zapier? puppeteer? esperar?). |
| Modelos L1 deciden cosas fuera de su scope | El criterio de aceptación de cada T-X-L1 es 100% mecánico. Si un L1 está "decidiendo", marcar `blocked` y escalar. |
| Drift entre `TOOL_FUNCTIONS` legacy y skills nuevas durante la transición | T-13 + T-14 documentan inventario; Fase 2 no arranca hasta que `legacy_bridge` cubra el 100% (verificación: `registry.list().length >= 52`). |

## Métricas de cierre

Antes de marcar Fase 1 como `done`:

- [ ] 6 skills nuevas registradas (custom_fields, knowledge_bases, calendars, pipelines, tags, forms, workflows + deploy_snapshot esqueleto = 7 archivos, varias sub-skills).
- [ ] `registry.list().length >= 60` (52 legacy bridged + skills nuevas).
- [ ] `mcp_config.json` cubre todos los scopes requeridos por las skills registradas.
- [ ] `npm run typecheck` verde.
- [ ] Todos los tests verdes (o `skip` con razón documentada).
- [ ] Smoke test E2E manual desde Telegram funciona (criterio del § "Verificación E2E global").
- [ ] [docs/data_model_automatizaciones.md](../docs/data_model_automatizaciones.md) publicado.
- [ ] [docs/skills_migration_status.md](../docs/skills_migration_status.md) publicado.
- [ ] [docs/ghl_api_gaps.md](../docs/ghl_api_gaps.md) actualizado si hay gaps.
