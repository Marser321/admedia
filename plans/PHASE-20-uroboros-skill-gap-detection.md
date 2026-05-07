# PHASE 20 — Uroboros V2: Skill Gap Detection & Auto-Suggestion

> **Estado**: ✅ closed (Sistema proactivo de expansión de skills)
> **Predecesoras**: PHASE-19 recomendable (genera datos para entrenar el detector)
> **Owner sugerido**: L3 (Opus) para diseño del detector + scaffolder; L2 para UI de revisión
> **Decisiones referenciadas**: D-01 (extender Node.js), D-02 (mcp_config como fuente de capacidades)

---

## 🎯 Contexto: el problema

El sistema tiene 70 skills formales. Pero GHL tiene cientos de endpoints, y los rubros nuevos (legal, e-commerce, salud) van a pedir cosas que el agente NO sabe hacer. Hoy:

1. Usuario pregunta "creá un calendario con horarios partidos para el viernes"
2. Agente responde "no tengo skill para eso" o intenta workaround mediocre
3. Mario nunca se entera, o se entera meses después
4. Crecimiento del catálogo es lento y reactivo

**Visión Uroboros**: el sistema **detecta sus propios gaps**, genera un **stub de skill nueva** con zod schema + test base + entry en `mcp_config.json`, y lo deja para review humano. El humano aprueba o rechaza. Si aprueba, el stub se completa con el código real (Mario o un L1 lo termina).

Es el código mejorándose a sí mismo — gated por humano (D-LEARN).

---

## 🏗️ Diseño técnico

### Detección de gaps (3 señales)

1. **Auto-reportada por el agente**: prompt instruction le dice al modelo que cuando no pueda resolver algo, devuelva un payload estructurado:
   ```xml
   <skill-gap>
     <description>Crear calendario con horarios discontinuos</description>
     <suggested_name>create_split_schedule_calendar</suggested_name>
     <ghl_endpoint_guess>POST /calendars (con campo segments[])</ghl_endpoint_guess>
   </skill-gap>
   ```
2. **Análisis de errores**: action_logs con type="SYSTEM" y status="error" — agruparlos por mensaje. Si "Skill X no registrada" aparece >5 veces → gap.
3. **Análisis de respuestas**: conversaciones donde el agente respondió texto plano sin tool call (heurística: >3 turnos sin function calls + pregunta operacional) → posible gap.

### Componentes nuevos

```
packages/core/src/skills/internal/
   └── propose_new_skill.ts    ← skill que el agente puede invocar
                                  cuando detecta gap

apps/web/src/lib/skill-suggestions/
   ├── detector.ts             ← analiza logs y conversations
   ├── scaffolder.ts           ← genera código TS de la skill
   └── stub-templates/         ← plantillas por dominio GHL

apps/web/src/app/admin/skill-gaps/
   └── page.tsx                ← UI de review

DB: tabla `skill_suggestion`
```

---

## 📋 Microtareas

### T-20.1 [L3] — Skill `propose_new_skill` (auto-report del agente)

**Archivo nuevo**: `packages/core/src/skills/internal/propose_new_skill.ts`

**Plantilla**:
```ts
import { z } from "zod";
import type { Skill } from "../types.js";

export const proposeNewSkillInputSchema = z.object({
  description: z.string().min(20).describe(
    "Qué hace la skill propuesta. Una oración clara desde la perspectiva del usuario."
  ),
  suggested_name: z.string().regex(/^[a-z_]+$/).describe(
    "Nombre snake_case sugerido. Ejemplo: 'create_split_schedule_calendar'."
  ),
  ghl_endpoint_guess: z.string().optional().describe(
    "Endpoint REST de GHL que probablemente sirve, si lo conocés. Ej: 'POST /calendars'."
  ),
  example_input: z.record(z.unknown()).optional().describe(
    "Ejemplo de los argumentos que recibiría la skill."
  ),
  user_request_excerpt: z.string().describe(
    "Cita textual del mensaje del usuario que evidenció el gap."
  ),
});

export const proposeNewSkill: Skill = {
  name: "propose_new_skill",
  description: "Cuando NO puedas resolver una solicitud porque te falta una skill, llamá esta función con la propuesta. NO uses esta skill para pedir aclaraciones — solo cuando esté claro que la capacidad no existe.",
  inputSchema: proposeNewSkillInputSchema,
  requiredScopes: [],
  requiredRole: "any",
  confirmBeforeWrite: false,
  async execute(ctx, input) {
    // No llama a GHL — solo persiste la sugerencia
    // El handler vive en el web layer (la skill devuelve un payload que el runtime
    // captura y persiste vía core-bridge → DB).
    return {
      ok: true,
      data: {
        message: "Sugerencia registrada. Un humano la revisará.",
        suggestion: { ...input, locationId: ctx.locationId, userId: ctx.userId },
      },
    };
  },
};

export const skills = [proposeNewSkill];
```

**Registrar en `packages/core/src/skills/index.ts`**:
```ts
import { skills as proposeNewSkillSkills } from "./internal/propose_new_skill.js";
// ...
export const allFormalSkills: Skill<any, any>[] = [
  // ... existentes
  ...proposeNewSkillSkills,
];
```

**Hook en runtime**: cuando se invoca `propose_new_skill`, el handler en `apps/web/src/app/api/chat/route.ts` debe interceptar el resultado y hacer `db.insert(skillSuggestions).values(...)`. Esto requiere refactor menor del runtime (devolver tool call results al handler).

**Acceptance**:
- Skill registrada y descubrible por el LLM.
- Cuando el LLM la invoca, el suggestion se persiste en DB.
- Test unitario con mock LLM que devuelve un function call a `propose_new_skill`.

---

### T-20.2 [L1] — Schema DB `skill_suggestion`

**Archivo a editar**: `apps/web/src/lib/db/schema.ts`

```ts
export const skillSuggestions = sqliteTable("skill_suggestion", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  description: text("description").notNull(),
  suggestedName: text("suggested_name").notNull(),
  ghlEndpointGuess: text("ghl_endpoint_guess"),
  exampleInput: text("example_input"), // JSON
  userRequestExcerpt: text("user_request_excerpt").notNull(),
  source: text("source").$type<"agent_self_reported" | "error_pattern" | "no_tool_call_pattern">().notNull(),
  occurrences: integer("occurrences").default(1),  // dedupe counter
  status: text("status").$type<"pending" | "approved" | "rejected" | "implemented">().default("pending"),
  rejectReason: text("reject_reason"),
  generatedStubPath: text("generated_stub_path"),  // path al stub si fue scaffoldeado
  locationId: text("location_id"),
  userId: text("user_id").references(() => users.id),
  reviewedBy: text("reviewed_by").references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
});
```

Correr `npm run db:push --workspace=web`.

**Acceptance**:
- Tabla existe.
- Migration aplicada sin romper datos existentes.

---

### T-20.3 [L2] — Detector basado en patterns (cron weekly)

**Archivo nuevo**: `apps/web/src/lib/skill-suggestions/detector.ts`
**Endpoint**: `apps/web/src/app/api/cron/skill-gap-detection/route.ts`

**Lógica**:
```ts
// Source 1: error patterns en action_logs
const errorPatterns = await db.select({
  endpoint: actionLogs.endpoint,
  count: sql`count(*)`,
}).from(actionLogs)
  .where(and(eq(actionLogs.status, "error"), gte(actionLogs.createdAt, oneWeekAgo)))
  .groupBy(actionLogs.endpoint)
  .having(sql`count(*) >= 5`)
  .all();

for (const p of errorPatterns) {
  // Si el endpoint matchea pattern "Skill X no registrada"
  // → insertar suggestion con source="error_pattern"
}

// Source 2: conversaciones con muchos turnos sin tool calls
const candidateConvs = await db.execute(sql`
  SELECT conversation_id, COUNT(*) as turn_count
  FROM message
  WHERE role IN ('user', 'assistant')
    AND created_at >= ${oneWeekAgo}
  GROUP BY conversation_id
  HAVING turn_count > 6
`);
// Para cada candidata: cargar mensajes, verificar 0 action_logs de tool calls
// Si confirmed: usar Gemini para inferir qué skill faltaba (prompt: "qué tool hubiera sido útil")
```

**Acceptance**:
- Endpoint corre sin error.
- En la tabla `skill_suggestion` aparecen entries con source distinto.
- Dedupe: si una suggestion con `suggested_name` ya existe → incrementar `occurrences`.

---

### T-20.4 [L2] — Scaffolder: genera stub de skill TS

**Archivo nuevo**: `apps/web/src/lib/skill-suggestions/scaffolder.ts`

**Función pura**:
```ts
export interface SkillStubInput {
  name: string;        // "create_split_schedule_calendar"
  description: string;
  ghlEndpoint?: string; // "POST /calendars"
  exampleInput?: Record<string, unknown>;
}

export function generateSkillStub(input: SkillStubInput): {
  filename: string;          // "calendars-split-schedule.ts"
  content: string;           // código TS completo
  testContent: string;       // test base
  registryPatch: string;     // diff sugerido para skills/index.ts
} {
  // Inferir zod schema desde exampleInput
  const schemaFields = inferZodSchema(input.exampleInput);

  const content = `
import { z } from "zod";
import type { Skill } from "../types.js";

// AUTO-GENERADO — revisar antes de usar en producción.
// TODO: validar el endpoint real contra docs.gohighlevel.com

export const ${input.name}InputSchema = z.object({
${schemaFields}
});

export const ${camelize(input.name)}: Skill = {
  name: "${input.name}",
  description: ${JSON.stringify(input.description)},
  inputSchema: ${input.name}InputSchema,
  requiredScopes: [], // TODO: verificar scopes en mcp_config.json
  requiredRole: "internal", // por defecto restrictivo
  confirmBeforeWrite: true, // por defecto seguro
  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request(
        "${input.ghlEndpoint?.split(" ")[0] || "POST"}",
        \`${input.ghlEndpoint?.split(" ")[1] || "/TODO"}\`,
        input,
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const skills = [${camelize(input.name)}];
`;

  // ... testContent y registryPatch idem
  return { filename, content, testContent, registryPatch };
}
```

**Acceptance**:
- Tests unitarios verifican: nombre válido, schema zod parseable, código TS compilable.
- Output con `// TODO:` claros para que el humano sepa qué validar.

---

### T-20.5 [L2] — UI `/admin/skill-gaps`

**Archivo nuevo**: `apps/web/src/app/admin/skill-gaps/page.tsx`

**Vista**:
- Lista de `skill_suggestion` ordenada por `occurrences DESC, createdAt DESC`.
- Para cada item:
  - Cards: `description`, `suggested_name`, `source`, `occurrences`, `userRequestExcerpt`.
  - Botones: **Approve & Scaffold** / **Reject** / **Mark as duplicate of: [select]**.
  - Al approve: llamar `/api/admin/skill-gaps/<id>/scaffold` que genera el stub y devuelve `{ stubPath, registryPatch }`.
  - Mostrar el código generado en un panel a la derecha (read-only, con botón "Copy" para que Mario lo pegue en el editor).

**Endpoints nuevos**:
- `GET /api/admin/skill-gaps` — lista
- `POST /api/admin/skill-gaps/<id>/scaffold` — genera stub
- `POST /api/admin/skill-gaps/<id>/approve` — marca approved
- `POST /api/admin/skill-gaps/<id>/reject` — marca rejected con razón

**Acceptance**:
- Solo internals acceden.
- Approve genera stub y muestra código.
- Reject pide razón obligatoria.

---

### T-20.6 [L1] — Tests del scaffolder

**Archivo nuevo**: `apps/web/src/lib/skill-suggestions/__tests__/scaffolder.test.ts`

5 fixtures de input → output esperado. Verificar:
- Output compila TypeScript.
- Output pasa zod parse del schema generado.
- Nombre transformado correctamente (snake_case → camelCase para const).
- TODO comments presentes.

---

## 🔍 Resumen ejecutivo

| Microtarea | Owner | Tiempo | Complejidad |
|---|---|---|---|
| T-20.1 propose_new_skill | L3 | 2h | Skill + hook en handler chat |
| T-20.2 schema DB | L1 | 30 min | Drizzle |
| T-20.3 detector | L2 | 3h | SQL + análisis Gemini |
| T-20.4 scaffolder | L2 | 3h | Generación TS + zod inference |
| T-20.5 UI admin | L2 | 2.5h | 4 endpoints + page |
| T-20.6 tests | L1 | 1.5h | 5 fixtures |

**Orden**: T-20.2 → T-20.1 → T-20.3 → T-20.4 → T-20.5 → T-20.6

## 📦 Definition of Done

- [x] Skill `propose_new_skill` registrada y operativa
- [x] Cron de detector corre y popula `skill_suggestion`
- [x] Scaffolder genera código TS válido
- [x] UI `/admin/skill-gaps` permite review + scaffold
- [x] Mario puede aprobar una suggestion → recibir código → pegarlo en editor → 1 nueva skill operativa con < 30 min de trabajo humano
- [x] Typecheck + tests verdes
