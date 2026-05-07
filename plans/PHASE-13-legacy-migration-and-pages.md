# PHASE 13 — Legacy Migration Sprint + Páginas con datos reales

> **Estado**: 📋 redactada, lista para ejecutar
> **Predecesora**: Fase 12 (T-12A.2 done por Opus)
> **Sucesora**: Fase 14 (Smoke test + Visual mapping)
> **Owner**: distribuir entre modelos L1/L2 (Haiku / Sonnet)
> **Decisiones referenciadas**: D-01, D-02, D-08, D-10, D-AUD

---

## 🎯 Objetivo de la fase

Cerrar dos deudas operativas que dejaron las fases anteriores:

1. **Migrar las skills legacy restantes** del bridge a skills formales (zod + roles + confirmBeforeWrite). Esto reduce deuda técnica y le da al modelo schemas estrictos en cada call.
2. **Reemplazar mock data en páginas** clave de la web app por queries reales de DB.

Ambos son **trabajo predominantemente mecánico**: copiar template, ajustar schema zod, registrar en barrel. **Ideal para L1 (Haiku)**. Lo arquitectónico ya está resuelto.

---

## 📋 Bloques de trabajo

### BLOQUE A — Migración de skills legacy [L1, repetitivo]

**Contexto**: el `legacy_bridge.ts` (en `packages/core/src/skills/legacy_bridge.ts`) envuelve todas las funciones de `TOOL_FUNCTIONS` que NO tienen una skill formal con su mismo nombre. A medida que migrás una función legacy a formal, el bridge deja de cubrirla automáticamente.

**Objetivo**: dejar el bridge en cero. Cada función de `TOOL_FUNCTIONS` debe tener su Skill formal equivalente.

#### Cómo identificar qué falta migrar

```bash
cd packages/core
# 1. Lista las funciones legacy
grep -E "^export const \w+: ToolFn" src/ghl/tools.ts | sed 's/.*const \(\w*\):.*/\1/'

# 2. Lista las skills formales registradas
grep -h "name: \"" src/skills/ghl/*.ts | sed 's/.*name: "\([^"]*\)".*/\1/' | sort -u
```

Las funciones que aparecen en (1) pero no en (2) están en el bridge y requieren migración.

#### Lista priorizada (a confirmar con el comando arriba)

Probable lista de funciones aún en bridge (verificar antes de tocar):
- `list_webhooks`, `create_webhook`, `delete_webhook` → **archivo nuevo**: `skills/ghl/webhooks.ts`
- `read_business_context` → **archivo nuevo**: `skills/ghl/business_context.ts`
- `get_contact_history` → agregar a `skills/ghl/contacts.ts`
- `get_links`, `get_funnel_pages` → agregar a `skills/ghl/funnels.ts`
- `get_courses` → **archivo nuevo**: `skills/ghl/courses.ts`
- `get_subscriptions` → agregar a `skills/ghl/invoices.ts`
- `get_media_library` → **archivo nuevo**: `skills/ghl/media.ts`
- `get_location_details` → **archivo nuevo**: `skills/ghl/location.ts`
- `get_agency_products` → agregar a `skills/ghl/products.ts`
- `assign_lead` → agregar a `skills/ghl/users.ts`

> **Si alguna no aparece como legacy**, ya fue migrada. No la toques.

#### Microtarea T-13A.x — patrón a repetir [L1]

**Para cada función legacy** seguir EXACTAMENTE estos pasos. Una microtarea = una skill (o grupo cohesivo).

**Inputs**:
- Función legacy en `packages/core/src/ghl/tools.ts` (leer su signature + body)
- Template canónico en `packages/core/src/skills/ghl/_template.ts` (copiar de ahí)

**Pasos**:

1. **Localizar la función legacy** en `tools.ts`. Anotar:
   - Su signature (qué args recibe — usualmente `(client, args)`)
   - Endpoint GHL que llama (`ghl.request("METHOD", "/path", ...)`)
   - Tipo de operación: lectura (`GET`/`list`) o escritura (`POST`/`PUT`/`DELETE`)

2. **Determinar dónde va**:
   - Si ya existe un archivo temático (ej: `users.ts` para todo lo de usuarios) → agregar a ese archivo
   - Si no existe → crear archivo nuevo `skills/ghl/<dominio>.ts`

3. **Copiar el template**:
   ```bash
   cp packages/core/src/skills/ghl/_template.ts packages/core/src/skills/ghl/<nuevo>.ts
   ```
   (o copiar a mano si ya existe el archivo destino)

4. **Definir el schema zod del input** con `.describe()` en cada campo. Mirar la función legacy para ver qué args usa.

5. **Definir la `Skill`**:
   - `name`: snake_case del nombre legacy (sin cambios; mantener compatibilidad)
   - `description`: 1 línea legible para el LLM
   - `requiredScopes`: ver `mcp_config.json` (en raíz del repo) para los scopes que el endpoint necesita
   - `requiredRole`: lecturas → `"any"`, escrituras destructivas → `"internal"`, escrituras no destructivas → `"client"` o `"any"` según contexto
   - `confirmBeforeWrite`: lecturas → `false`. Escrituras → `true` salvo que sean idempotentes triviales (ej: re-asignar tag).

6. **Body de `execute`**: copiar la lógica de la función legacy, adaptando:
   - Reemplazar `args.X` por `input.X`
   - Reemplazar `client.locationId` por `ctx.locationId`
   - Reemplazar `throw err` por `return { ok: false, error: err.message }`
   - Si confirmBeforeWrite=true, agregar el bloque de `pendingConfirmation` (ver template línea 121-129)

7. **Registrar la skill** en el array `skills` del archivo:
   ```ts
   export const skills = [searchContacts, getContact, /* nueva skill aquí */];
   ```

8. **Agregar al barrel** en `packages/core/src/skills/index.ts`:
   ```ts
   import { skills as nuevoSkills } from "./ghl/nuevo.js";
   // ...
   export const allFormalSkills: Skill<any, any>[] = [
     // ...
     ...nuevoSkills,
   ];
   ```

9. **Test smoke** en `packages/core/src/skills/ghl/__tests__/<nuevo>.test.ts`:
   - Copiar `_template.test.ts` como referencia
   - Mockear `GhlClient.request` para el endpoint correspondiente
   - Verificar que ejecuta sin errores y devuelve `{ ok: true, data: ... }`

10. **Verificar**:
    ```bash
    cd packages/core
    npx tsc --noEmit                # debe pasar
    npx vitest run                  # tests deben pasar (incluido el nuevo)
    ```

#### Lo que NO hay que hacer

- ❌ Borrar la función legacy de `tools.ts` (todavía hay tests/Telegram que la usan).
- ❌ Cambiar el `name` de la skill (rompe llamadas que vienen del LLM).
- ❌ Inventar scopes nuevos que no estén en `mcp_config.json`.
- ❌ Saltarse `ctx.locationId` (multi-tenant — D-08).

#### Acceptance criteria

- `npm run typecheck` verde
- Skill aparece en `registry.list()` (verificar con un script o test)
- `legacy_bridge` ya no la registra (porque ya hay formal con ese nombre)
- Test smoke pasa

---

### BLOQUE B — Página `/cases` con datos reales [L2]

**Contexto**: la página `/cases` actualmente muestra mock data hardcodeado (3 casos: John Doe, Sarah Smith, Mike Ross). Hay que reemplazar con queries reales sobre la tabla `conversations`.

#### Microtarea T-13B.1 — API `/api/cases` [L2]

**File nuevo**: `apps/web/src/app/api/cases/route.ts`

```ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { conversations, messages, users } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { getAuthedSession, getEffectiveLocationId, handleAuthError, AuthError } from "@/lib/auth-guard";

export async function GET(req: Request) {
  try {
    const session = await getAuthedSession();
    const { searchParams } = new URL(req.url);
    const requestedLocationId = searchParams.get("locationId");
    const effectiveLocationId = getEffectiveLocationId(session, requestedLocationId);

    // Query: conversaciones con conteo de mensajes y último mensaje
    const baseQuery = db
      .select({
        id: conversations.id,
        title: conversations.title,
        locationId: conversations.locationId,
        userId: conversations.userId,
        createdAt: conversations.createdAt,
        lastMessageAt: conversations.lastMessageAt,
        // sub-query para contar mensajes
        messageCount: sql<number>`(SELECT COUNT(*) FROM ${messages} WHERE ${messages.conversationId} = ${conversations.id})`,
      })
      .from(conversations)
      .orderBy(desc(conversations.lastMessageAt));

    const rows = effectiveLocationId
      ? await baseQuery.where(eq(conversations.locationId, effectiveLocationId)).all()
      : await baseQuery.all();

    return NextResponse.json({ cases: rows });
  } catch (error: unknown) {
    if (error instanceof AuthError) return handleAuthError(error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ cases: [], error: message }, { status: 500 });
  }
}
```

**Verificación**: `curl http://localhost:3000/api/cases` con cookie auth → devuelve array de conversaciones reales.

#### Microtarea T-13B.2 — Conectar `/cases/page.tsx` [L2]

**File**: `apps/web/src/app/cases/page.tsx`

Reemplazar el array `mockCases` por un `useEffect` que fetch a `/api/cases`. Mantener el resto del UI (filtros, search, tarjetas) intacto.

```tsx
const [cases, setCases] = useState<CaseDTO[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  fetch("/api/cases")
    .then((r) => r.json())
    .then((data) => {
      setCases(data.cases || []);
      setLoading(false);
    });
}, []);
```

**Acceptance**: la página muestra conversaciones reales (las que existen en la DB de seed o las generadas por chat).

#### Microtarea T-13B.3 — `/cases/[id]` página detalle [L2]

**File nuevo**: `apps/web/src/app/cases/[id]/page.tsx`

Mostrar:
- Título de la conversación
- Lista de mensajes (con role + content + timestamp)
- ActionLogs asociados a la conversación (filtrar por `conversationId`)
- Botón "Cerrar caso" → POST `/api/lessons/extract` con `conversationId`

**Mock-up estructural**:
```tsx
export default function CaseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<{ conversation, messages, actionLogs } | null>(null);
  // fetch a /api/cases/[id]
  // render messages como chat history readonly
  // botón "Cerrar y extraer lección" → POST /api/lessons/extract
}
```

**API nueva** `apps/web/src/app/api/cases/[id]/route.ts`: GET devuelve `{ conversation, messages, actionLogs }`. Filtrar locationId con auth-guard.

---

### BLOQUE C — Página `/admin` con métricas reales [L2]

**Contexto**: el admin dashboard hoy tiene 4 stats hardcodeadas (1,284 conversaciones, 42 locations, etc.). Reemplazar por COUNTs reales.

#### Microtarea T-13C.1 — API `/api/admin/stats` [L1]

**File nuevo**: `apps/web/src/app/api/admin/stats/route.ts`

Solo accesible para `role=internal`. Devuelve:

```ts
{
  totalConversations: number,    // SELECT COUNT(*) FROM conversation
  totalLocations: number,        // SELECT COUNT(DISTINCT location_id) FROM conversation
  totalLessons: { pending, approved, rejected }, // GROUP BY status
  totalActionLogs: number,
  recentConversations: Array<{ id, title, locationId, createdAt }>, // top 10 by lastMessageAt
}
```

#### Microtarea T-13C.2 — Conectar `/admin/page.tsx` [L1]

Reemplazar los stats hardcodeados por fetch a `/api/admin/stats`.

---

### BLOQUE D — Lista de snapshots integrada con customs [L2]

**Contexto**: ya hay backend funcional para custom snapshots (`/api/snapshots/list` los devuelve), pero la UI `/snapshots/page.tsx` aún no los muestra distintos de los base.

#### Microtarea T-13D.1 — UI distingue base vs custom [L2]

**File**: `apps/web/src/app/snapshots/page.tsx`

Cambios:
1. Fetch sigue igual (`GET /api/snapshots/list`) pero ahora la respuesta tiene `{ snapshots, base, custom }`.
2. Renderizar dos secciones: "Catálogo base" (los 4 rubros YAML) y "Mis versiones personalizadas" (los customs).
3. Cada custom muestra: badge "Custom", nombre, basado en `<base>`, fecha de creación.
4. Botón "Editar" en customs → `/snapshots/<custom:uuid>/edit`
5. Botón "Eliminar" en customs → DELETE `/api/snapshots/<custom:uuid>` (con confirm)

**Acceptance**:
- Si no hay customs, sección oculta o vacía con CTA "Personalizá un snapshot del catálogo"
- Customs solo aparecen para users del locationId correcto (server-side ya filtra)

---

### BLOQUE E — Skills migration tracker [L1]

**Contexto**: el doc `docs/skills_migration_status.md` está desactualizado (de 2026-05-04). Hay que regenerarlo.

#### Microtarea T-13E.1 — Regenerar status doc [L1]

**Tarea**: ejecutar el comando del Bloque A para listar legacy vs formal y actualizar la tabla en `docs/skills_migration_status.md`. Una columna nueva `Migrada Fase 13` con fecha si fue migrada en este sprint.

---

## 🔍 Cómo ejecutar este plan

1. Un humano (Mario) asigna microtareas a modelos pequeños vía sus tareas.
2. **Cada microtarea es ≤200 líneas** (regla del repo) y autónoma — no requiere leer toda la fase.
3. El modelo abre el archivo objetivo, copia el patrón del template, valida con `npm run typecheck`, y reporta.
4. Si algo no encaja con el template, **frenar y escalar a Opus**.

## ⚠️ Restricciones (NO romper)

- **Nunca** modificar `executeSnapshotDeploy`, `loadSnapshotById`, ni `core-bridge.ts` — son territorio Opus.
- **Nunca** tocar la firma de `Skill`, `SkillResult` ni `SessionContext`.
- **Siempre** validar `ctx.locationId` (multi-tenant D-08).
- **Siempre** preservar `name` de skills legacy (compatibilidad con prompts).
- Si una migración requiere romper backward-compat → frenar y consultar.

## 📦 Definition of Done (toda la fase)

- [ ] `legacy_bridge.ts` registra 0 skills (todas migradas)
- [ ] `/cases` muestra datos reales (no mock)
- [ ] `/cases/[id]` funcional con messages + close button
- [ ] `/admin` con métricas reales
- [ ] `/snapshots` distingue base vs custom
- [ ] `docs/skills_migration_status.md` actualizado
- [ ] `npm run typecheck` verde
- [ ] Tests existentes siguen pasando

---

*Esta fase es ejecutable casi 100% por Sonnet/Haiku. Si surgen decisiones arquitectónicas, escalar.*
