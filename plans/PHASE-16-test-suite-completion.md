# PHASE 16 — Test Suite Completion

> **Estado**: 📋 lista para ejecutar
> **Predecesoras**: ninguna estricta (puede correr en paralelo con PHASE-15)
> **Owner sugerido**: L1 (Haiku) para tests mecánicos, L2 (Sonnet) para E2E + multi-tenant

---

## 🎯 Contexto

Hoy hay tests unitarios sólidos en `packages/core/src/skills/ghl/__tests__/` (calendars, contacts, custom_fields, etc) y en `learning/__tests__/` (extract, search). PERO faltan:

1. Tests E2E del runtime (con mock GhlClient + Gemini)
2. Tests de aislamiento multi-tenant para todas las API routes (D-08 — crítico)
3. Tests para las skills nuevas de PHASE-13 (webhooks, business_context, courses, media, location)
4. Test del `store-pgvector.ts` (5 ocurrencias originales de `any`, refactorizadas por Opus)
5. Tests smoke para los endpoints `/api/cases`, `/api/admin/stats`, `/api/snapshots/*` agregados en PHASE-13
6. Lesson extraction benchmark (D-14 lo exige formalmente)

Esta fase deja el código con coverage real, no solo aspiracional.

---

## 📋 Microtareas

### T-16.1 [L2] — E2E test del AgentRuntime con mock GhlClient

**Archivo nuevo**: `packages/core/src/agent/__tests__/runtime.e2e.test.ts`

**Objetivo**: verificar que el runtime invoca correctamente skills, maneja doble confirmación, y propaga errores.

**Plantilla**:
```ts
import { describe, it, expect, vi } from "vitest";
import { createAgentRuntime } from "../runtime.js";
import { createSkillsRegistry } from "../../skills/registry.js";
import type { Skill, SessionContext, GhlClient } from "../../index.js";

// Mock GhlClient — devuelve respuestas canned
const mockGhl: GhlClient = {
  locationId: "loc_test",
  request: vi.fn(async (method: string, endpoint: string) => {
    if (endpoint === "/contacts/" && method === "GET") {
      return { contacts: [{ id: "c1", name: "Juan" }] };
    }
    return {};
  }),
};

// Mock Gemini API: simular un function call
vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: vi.fn().mockImplementation(() => ({
    getGenerativeModel: () => ({
      startChat: () => ({
        sendMessage: vi.fn()
          .mockResolvedValueOnce({
            response: {
              candidates: [{
                content: {
                  parts: [{ functionCall: { name: "search_contacts", args: { query: "Juan", limit: 10 } } }],
                },
              }],
              text: () => "",
            },
          })
          .mockResolvedValueOnce({
            response: {
              candidates: [{ content: { parts: [{ text: "Encontré a Juan" }] } }],
              text: () => "Encontré a Juan",
            },
          }),
      }),
    }),
  })),
}));

describe("AgentRuntime E2E", () => {
  it("ejecuta una skill simple y devuelve la respuesta del modelo", async () => {
    const registry = createSkillsRegistry();
    const dummySkill: Skill = {
      name: "search_contacts",
      description: "test",
      inputSchema: /* ... */,
      requiredScopes: [],
      requiredRole: "any",
      confirmBeforeWrite: false,
      async execute(ctx, input, deps) {
        const r = await deps.ghl.request("GET", "/contacts/");
        return { ok: true, data: r };
      },
    };
    registry.register(dummySkill);

    const runtime = createAgentRuntime({
      apiKeys: ["fake-key"],
      systemPrompt: "test",
      skillsRegistry: registry,
      skillDeps: { ghl: mockGhl },
      sessionContext: { userId: "u1", role: "internal", locationId: "loc_test" },
    });

    const reply = await runtime.process("Buscá a Juan", []);
    expect(reply).toContain("Juan");
    expect(mockGhl.request).toHaveBeenCalled();
  });

  it("respeta el flujo de doble confirmación", async () => {
    // Skill con confirmBeforeWrite: la primera invocación debe devolver pendingConfirmation
    // sin tocar GHL. La segunda invocación (con confirmed=true) ejecuta.
    // ... (ver runtime.ts líneas 113-122 para el flujo)
  });

  it("falla con error legible si la skill devuelve { ok: false }", async () => {
    // ...
  });
});
```

**Criterio de aceptación**:
- 3+ tests pasando que cubran: ejecución happy path, doble confirmación, manejo de error.
- Coverage del archivo `runtime.ts` > 70%.

---

### T-16.2 [L2] — Multi-tenant isolation tests

**Archivos nuevos**: `apps/web/__tests__/multi-tenant/*.test.ts` (uno por API route)

**Objetivo**: para cada API route que toca DB, verificar que un client con `locationId=A` NO puede leer/escribir datos de `locationId=B`. Es la validación más crítica de D-08.

**Plantilla** (ej: `lessons-isolation.test.ts`):
```ts
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { lessons, users } from "@/lib/db/schema";
import { GET, POST } from "@/app/api/lessons/route";

// Helper para mockear sesión auth
function mockSession(role: "client" | "internal", locationId: string | null, userId = "u1") {
  vi.mock("@/auth", () => ({
    auth: async () => ({ user: { id: userId, role, locationId } }),
  }));
}

describe("/api/lessons multi-tenant", () => {
  beforeEach(async () => {
    // Reset DB con seed: 2 lessons, locationIds distintos
    await db.delete(lessons);
    await db.insert(lessons).values([
      { title: "Lección A", problem: "P", locationId: "loc_A", visibility: "private" },
      { title: "Lección B", problem: "P", locationId: "loc_B", visibility: "private" },
      { title: "Cross-tenant", problem: "P", locationId: null, visibility: "cross-tenant" },
    ]);
  });

  it("client en loc_A solo ve sus propias lessons + cross-tenant", async () => {
    mockSession("client", "loc_A");
    const res = await GET(new Request("http://localhost/api/lessons"));
    const data = await res.json();
    expect(data.lessons.map(l => l.title).sort()).toEqual(["Cross-tenant", "Lección A"]);
  });

  it("internal ve TODAS las lessons", async () => {
    mockSession("internal", null);
    const res = await GET(new Request("http://localhost/api/lessons"));
    const data = await res.json();
    expect(data.lessons.length).toBe(3);
  });

  it("client NO puede crear lesson con locationId distinto al suyo", async () => {
    mockSession("client", "loc_A");
    const body = JSON.stringify({
      action: "create",
      lesson: { title: "Hack", problem: "...", locationId: "loc_B" },
    });
    const res = await POST(new Request("http://localhost/api/lessons", { method: "POST", body }));
    expect(res.status).toBe(403);
  });

  it("client NO puede aprobar lessons (solo internal)", async () => {
    mockSession("client", "loc_A");
    const body = JSON.stringify({ action: "approve", lessonId: "anything" });
    const res = await POST(new Request("http://localhost/api/lessons", { method: "POST", body }));
    expect(res.status).toBe(403);
  });
});
```

**Repetir para**:
- `/api/cases` y `/api/cases/[id]`
- `/api/action-logs`
- `/api/snapshots/[id]` y `/api/snapshots/[id]/customize`
- `/api/admin/stats` (debe rechazar role=client con 403)
- `/api/lessons/extract`

**Criterio de aceptación**:
- Una suite por API route (~6 archivos).
- Cobertura mínima: lectura cross-tenant denegada, escritura cross-tenant denegada, role-only endpoints respetan rol.
- Todos los tests pasan.

---

### T-16.3 [L1] — Tests para skills nuevas de PHASE-13

**Archivos nuevos**:
- `packages/core/src/skills/ghl/__tests__/webhooks.test.ts`
- `.../business_context.test.ts`
- `.../courses.test.ts`
- `.../media.test.ts`
- `.../location.test.ts`

**Plantilla** (mirar `_template.test.ts` o `calendars.test.ts` para el patrón):
```ts
import { describe, it, expect, vi } from "vitest";
import { skills as webhooksSkills } from "../webhooks.js";
import type { GhlClient, SessionContext } from "../../../index.js";

const mockGhl: GhlClient = {
  locationId: "loc_test",
  request: vi.fn(),
};

const ctx: SessionContext = { userId: "u1", role: "internal", locationId: "loc_test" };

describe("webhooks skills", () => {
  it("list_webhooks llama al endpoint correcto", async () => {
    (mockGhl.request as any).mockResolvedValueOnce({ webhooks: [{ id: "w1" }] });
    const skill = webhooksSkills.find((s) => s.name === "list_webhooks");
    expect(skill).toBeDefined();
    const result = await skill!.execute(ctx, {}, { ghl: mockGhl });
    expect(result.ok).toBe(true);
    expect(mockGhl.request).toHaveBeenCalledWith(
      "GET",
      expect.stringContaining("/webhooks"),
      expect.anything(),
      expect.anything(),
    );
  });

  it("create_webhook requiere doble confirmación", async () => {
    const skill = webhooksSkills.find((s) => s.name === "create_webhook");
    const result = await skill!.execute(
      { ...ctx, confirmed: false },
      { url: "https://example.com", events: ["ContactCreate"] },
      { ghl: mockGhl },
    );
    expect(result.ok).toBe(false);
    expect(result.pendingConfirmation).toBeDefined();
  });

  // ... más tests
});
```

**Criterio de aceptación**:
- Un test file por archivo de skill nuevo (5 totales).
- Mínimo 2 tests cada uno (happy path + edge case).
- `npm test` verde.

---

### T-16.4 [L2] — Tests de store-pgvector con docker postgres

**Archivo nuevo**: `packages/core/src/learning/__tests__/store-pgvector.test.ts`

**Objetivo**: validar que `createPgVectorLessonStore` funciona contra una instancia real de Postgres con pgvector.

**Pre-requisito**: docker compose en CI con servicio Postgres.

**docker-compose.test.yml** (en raíz):
```yaml
services:
  postgres:
    image: ankane/pgvector:latest
    environment:
      POSTGRES_PASSWORD: test
      POSTGRES_DB: testdb
    ports: ["5433:5432"]
```

**Test**:
```ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createPgVectorLessonStore } from "../store-pgvector.js";
import { createGeminiEmbeddingProvider } from "../embeddings.js";
import pg from "pg";

const TEST_URL = "postgres://postgres:test@localhost:5433/testdb";

beforeAll(async () => {
  // Skip si no hay Postgres disponible
  if (!process.env.PGVECTOR_TEST) return;
  // Crear schema
  const client = new pg.Client(TEST_URL);
  await client.connect();
  await client.query(`CREATE EXTENSION IF NOT EXISTS vector;`);
  // ... CREATE TABLE lesson_candidate, lesson_approved (mirror del schema FTS)
  await client.end();
});

describe.skipIf(!process.env.PGVECTOR_TEST)("PgVectorLessonStore", () => {
  it("inserta y recupera candidate", async () => {
    const store = createPgVectorLessonStore({
      connectionString: TEST_URL,
      embeddingProvider: { embed: async () => new Array(768).fill(0) }, // mock
    });
    const inserted = await store.insertCandidate({ /* ... */ });
    expect(inserted.id).toBeDefined();
    const fetched = await store.getCandidate(inserted.id);
    expect(fetched?.title).toBe(inserted.title);
    await store.close();
  });

  it("filtra por locationId en search para clientes", async () => {
    // ... insert 2 lessons en locationIds distintos, search como client → ve solo la suya + cross-tenant
  });

  it("close() libera el pool", async () => {
    const store = createPgVectorLessonStore({ connectionString: TEST_URL, embeddingProvider: /* ... */ });
    await store.close();
    // Subsequent queries deben fallar
    await expect(store.getCandidate("x")).rejects.toThrow();
  });
});
```

**Criterio de aceptación**:
- Tests pasan localmente con `PGVECTOR_TEST=1 npm test` + docker compose up.
- En CI sin Postgres: tests se saltan (no fallan).
- Cobertura: insert, get, listPending, search con tenant filter, approve, close.

---

### T-16.5 [L2] — Lesson extraction benchmark (D-14)

**Archivo nuevo**: `packages/core/src/learning/__tests__/extract-benchmark.test.ts`
**Fixtures nuevos**: `packages/core/src/learning/__tests__/fixtures/conversations/*.json` (5 archivos)

**Objetivo**: D-14 exige benchmark formal. Para cada conversación fixture, comparar el output de `extractLesson` contra el "expected" predefinido.

**Estructura del fixture**:
```json
{
  "conversation": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ],
  "expected": {
    "title": "...",
    "shouldSkip": false,
    "tagsContains": ["migratorio"],
    "skillsUsedMin": 2
  }
}
```

**Test**:
```ts
import { describe, it, expect } from "vitest";
import { extractLesson } from "../extract.js";
import * as fs from "node:fs";
import * as path from "node:path";

const FIXTURES_DIR = path.resolve(__dirname, "fixtures/conversations");

describe("Lesson extraction benchmark (D-14)", () => {
  const files = fs.readdirSync(FIXTURES_DIR).filter((f) => f.endsWith(".json"));

  for (const file of files) {
    it(`extrae correctamente ${file}`, async () => {
      const fixture = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, file), "utf-8"));

      // Mock generateFn — usar Gemini real con clave de tests, o un mock determinístico
      const mockGenerate = async (_prompt: string) => JSON.stringify({
        title: fixture.expected.title,
        problem: "...",
        // ... el modelo "real" devolvería esto
      });

      const result = await extractLesson({
        conversationHistory: fixture.conversation,
        generateFn: mockGenerate,
      });

      if (fixture.expected.shouldSkip) {
        expect(result.skip).toBe(true);
      } else {
        expect(result.lesson?.title.toLowerCase()).toContain(fixture.expected.title.toLowerCase().slice(0, 20));
        if (fixture.expected.tagsContains) {
          for (const tag of fixture.expected.tagsContains) {
            expect(result.lesson?.tags).toContain(tag);
          }
        }
      }
    });
  }
});
```

**Crear los 5 fixtures**:
- `001-migratorio-visa-h1b.json` — conversación que termina con visa H1-B configurada
- `002-inmobiliaria-pipeline-comprador.json`
- `003-trivial-saludos.json` — debe SKIP
- `004-credito-disputa-fcra.json`
- `005-gimnasio-retencion.json`

**Criterio de aceptación**:
- 5 fixtures + 5 tests pasan.
- Si el prompt cambia (`packages/core/src/learning/extract.ts`), re-correr el benchmark es obligatorio.

---

### T-16.6 [L1] — Tests smoke de las API routes nuevas

**Archivos nuevos**:
- `apps/web/__tests__/api/cases.test.ts`
- `apps/web/__tests__/api/admin-stats.test.ts`
- `apps/web/__tests__/api/snapshots-list.test.ts`
- `apps/web/__tests__/api/snapshots-customize.test.ts`

**Objetivo**: tests "happy path" — verificar que cada endpoint responde 200 con shape correcto cuando se le da input válido.

**Plantilla**:
```ts
import { describe, it, expect } from "vitest";
import { GET } from "@/app/api/cases/route";

vi.mock("@/auth", () => ({
  auth: async () => ({ user: { id: "u1", role: "internal", locationId: "loc_test" } }),
}));

describe("GET /api/cases", () => {
  it("devuelve array de cases con shape correcto", async () => {
    const res = await GET(new Request("http://localhost/api/cases"));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty("cases");
    expect(Array.isArray(data.cases)).toBe(true);
    if (data.cases.length > 0) {
      expect(data.cases[0]).toHaveProperty("id");
      expect(data.cases[0]).toHaveProperty("locationId");
    }
  });

  it("rechaza sin sesión", async () => {
    vi.mocked((await import("@/auth")).auth).mockResolvedValueOnce(null);
    const res = await GET(new Request("http://localhost/api/cases"));
    expect(res.status).toBe(401);
  });
});
```

**Criterio de aceptación**:
- 4 archivos de test, mínimo 2 tests cada uno (happy + auth fail).
- `npm test --workspace=web` verde.

---

## 🔍 Cómo ejecutar

| Microtarea | Owner | Tiempo | Dependencias |
|---|---|---|---|
| T-16.1 | L2 | 1.5h | — |
| T-16.2 | L2 | 2h | — (la más crítica para D-08) |
| T-16.3 | L1 | 1h | — |
| T-16.4 | L2 | 2h (con docker) | T-15.x no bloquea |
| T-16.5 | L2 | 1.5h | Acceso a Gemini (opcional con mock) |
| T-16.6 | L1 | 1h | — |

**Orden sugerido**: T-16.2 primero (la más crítica — multi-tenant). Después T-16.3 y T-16.6 (mecánicas). Después T-16.1, T-16.5, T-16.4.

## ⚠️ Restricciones

- **NO** mockear `db` desde Drizzle — usar SQLite in-memory (`:memory:`) para tests aislados o crear un test database file separado (`sqlite-test.db`).
- **NO** depender de servicios externos (GHL, Gemini) en tests unitarios — siempre mockear.
- Los tests deben correr en < 30s en total.

## 📦 Definition of Done

- [ ] 6 microtareas completadas
- [ ] `npm test` (workspace core) verde
- [ ] `npm test` (workspace web) verde
- [ ] Coverage del runtime.ts > 70%
- [ ] Multi-tenant tests cubren TODAS las API routes que tocan DB
- [ ] Lesson benchmark con 5 fixtures funcional
