# PHASE 14 — Smoke Test (T-12A.3) + Mapeo Visual (T-12A.4) + pgvector prod

> **Estado**: 📋 redactada, lista para ejecutar
> **Predecesora**: Fase 13 (Legacy migration + páginas reales)
> **Owner**: distribuir entre L1 (Haiku) para mecánica y L2 (Sonnet) para integración GHL real
> **Decisiones referenciadas**: D-11 (vector store dual), D-16 (visual mapping), D-08

---

## 🎯 Objetivo

Cerrar las microtareas restantes de la Fase 12 que quedaron pendientes:

- **T-12A.3** — Validar que el 100% de las skills GHL formales operan contra una sub-cuenta real de prueba (smoke test).
- **T-12A.4** — Generar y catalogar capturas reales de GHL para tutoriales visuales (D-16).
- **T-14X** — Implementar `store-pgvector.ts` para producción (D-11) — opcional pero pendiente.

---

## 📋 Bloques de trabajo

### BLOQUE A — Smoke test framework para skills GHL [L2]

**Objetivo**: poder correr un comando que ejecute todas las skills de lectura contra una sub-cuenta GHL real y reporte cuáles funcionan, cuáles devuelven error 401/403/404, cuáles tienen el endpoint roto.

#### Microtarea T-14A.1 — Suite de smoke tests en core [L2]

**File nuevo**: `packages/core/src/skills/__smoke__/run-smoke.ts`

```ts
/**
 * Smoke test runner: ejecuta todas las skills de lectura contra una sub-cuenta GHL real.
 * Uso: npm run smoke (configura GHL_API_KEY + GHL_LOCATION_ID en .env)
 */
import "dotenv/config";
import { allFormalSkills } from "../index.js";
import { createGhlClient } from "../../ghl/client.js";
import { executeSkill, createSkillsRegistry } from "../registry.js";
import type { SessionContext } from "../types.js";

interface SmokeResult {
  skillName: string;
  status: "ok" | "skipped" | "error";
  category: "read" | "write_skipped";
  durationMs: number;
  error?: string;
}

async function main() {
  const apiKey = process.env.GHL_API_KEY;
  const locationId = process.env.GHL_LOCATION_ID;
  if (!apiKey || !locationId) {
    console.error("GHL_API_KEY + GHL_LOCATION_ID requeridos");
    process.exit(1);
  }

  const ghl = createGhlClient({
    apiKey,
    baseUrl: process.env.GHL_BASE_URL || "https://services.leadconnectorhq.com",
    apiVersion: process.env.GHL_API_VERSION || "2021-07-28",
    locationId,
  });

  const registry = createSkillsRegistry();
  for (const s of allFormalSkills) {
    try { registry.register(s); } catch { /* dup */ }
  }

  const ctx: SessionContext = {
    userId: "smoke-test",
    role: "internal",
    locationId,
  };

  const results: SmokeResult[] = [];

  for (const skill of allFormalSkills) {
    // Skip writes — solo probamos lecturas en smoke
    if (skill.confirmBeforeWrite) {
      results.push({
        skillName: skill.name,
        status: "skipped",
        category: "write_skipped",
        durationMs: 0,
      });
      continue;
    }

    const start = Date.now();
    try {
      // Args mínimos: si la skill tiene campos requeridos, intentar con valores neutros.
      // El smoke acepta que algunas skills fallen por args insuficientes — esas se reportan
      // como `skipped` con motivo claro.
      const result = await executeSkill({
        registry, name: skill.name, ctx, input: {}, deps: { ghl },
      });
      results.push({
        skillName: skill.name,
        status: result.ok ? "ok" : "error",
        category: "read",
        durationMs: Date.now() - start,
        error: result.ok ? undefined : result.error,
      });
    } catch (err) {
      results.push({
        skillName: skill.name,
        status: "error",
        category: "read",
        durationMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Reporte
  const ok = results.filter((r) => r.status === "ok").length;
  const errored = results.filter((r) => r.status === "error").length;
  const skipped = results.filter((r) => r.status === "skipped").length;

  console.log("\n=== SMOKE TEST RESULTS ===");
  console.log(`Total: ${results.length} | OK: ${ok} | Error: ${errored} | Skipped: ${skipped}`);
  console.log("\n--- Errores ---");
  for (const r of results.filter((r) => r.status === "error")) {
    console.log(`  ❌ ${r.skillName}: ${r.error}`);
  }

  // Output JSON para CI / dashboard
  const json = JSON.stringify({ summary: { ok, errored, skipped, total: results.length }, results }, null, 2);
  await import("node:fs").then((fs) => fs.writeFileSync("smoke-results.json", json));
  console.log("\nResultados completos en smoke-results.json");

  process.exit(errored > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
```

**Agregar script** en `packages/core/package.json`:

```json
{
  "scripts": {
    "smoke": "tsx src/skills/__smoke__/run-smoke.ts"
  }
}
```

(Si `tsx` no está instalado: `npm install -D tsx` en el workspace del core — aprobar con humano antes.)

**Acceptance**:
- `cd packages/core && npm run smoke` corre sin tocar GHL en escrituras
- Genera `smoke-results.json` con summary + por-skill
- Exit code 0 si 0 errores, 1 si hay alguno

#### Microtarea T-14A.2 — Dashboard de salud GHL [L2]

**File nuevo**: `apps/web/src/app/admin/health/page.tsx`

Render del último `smoke-results.json`. Si no existe, mostrar CTA "Ejecutar smoke". Tabla:

| Skill | Categoría | Status | Error (si hay) | Duración |
|---|---|---|---|---|

Polling cada 30s para refrescar.

**API helper** `apps/web/src/app/api/admin/smoke/route.ts`: GET lee el JSON, POST dispara `npm run smoke` con `child_process.spawn` (solo internos, con rate limit).

**⚠️ Cuidado**: el POST solo debería estar disponible en dev o detrás de feature flag. En prod, smoke se corre en CI / cron.

#### Microtarea T-14A.3 — CI integration [L1]

**File**: `.github/workflows/smoke.yml` (si existe `.github/workflows/`)

```yaml
name: Smoke Test
on:
  schedule:
    - cron: "0 6 * * *"  # diario 06:00 UTC
  workflow_dispatch:
jobs:
  smoke:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: cd packages/core && npm run smoke
        env:
          GHL_API_KEY: ${{ secrets.GHL_API_KEY_SANDBOX }}
          GHL_LOCATION_ID: ${{ secrets.GHL_LOCATION_ID_SANDBOX }}
      - uses: actions/upload-artifact@v4
        with: { name: smoke-results, path: packages/core/smoke-results.json }
```

**Solo crear si Mario aprueba** (puede no querer GitHub Actions todavía).

---

### BLOQUE B — Mapeo visual de GHL [L1, mecánico + curatorial]

**Contexto**: D-16 establece que necesitamos un repositorio de capturas reales de GHL en `apps/web/public/visual-mapping/` para que el agente pueda referenciarlas en tutoriales.

**Estructura propuesta**:
```
apps/web/public/visual-mapping/
├── manifest.json
├── pipelines/
│   ├── 01-where-to-find-pipelines.png
│   ├── 02-create-new-pipeline.png
│   └── ...
├── workflows/
│   ├── 01-automation-menu.png
│   └── ...
├── custom-fields/
├── forms/
├── calendars/
└── kb/
```

#### Microtarea T-14B.1 — Schema del manifest [L1]

**File nuevo**: `apps/web/public/visual-mapping/manifest.json`

```json
{
  "version": 1,
  "updatedAt": "2026-05-XX",
  "categories": [
    {
      "id": "pipelines",
      "label": "Pipelines y Oportunidades",
      "ghlPath": "Sales > Opportunities",
      "tutorials": [
        {
          "id": "create-pipeline",
          "title": "Cómo crear un Pipeline",
          "steps": [
            { "image": "/visual-mapping/pipelines/01-menu.png", "caption": "Click en Sales → Opportunities" },
            { "image": "/visual-mapping/pipelines/02-new.png", "caption": "Botón '+ New Pipeline' en la esquina superior derecha" },
            { "image": "/visual-mapping/pipelines/03-stages.png", "caption": "Definí las etapas (lead → qualified → won)" }
          ]
        }
      ]
    }
  ]
}
```

#### Microtarea T-14B.2 — Skill `show_visual_tutorial` [L2]

**File nuevo**: `packages/core/src/skills/internal/visual_tutorial.ts`

Skill que recibe `tutorialId` y devuelve la lista de pasos+imágenes. El frontend renderiza con el componente `TutorialCard` que ya existe.

```ts
import { z } from "zod";
import type { Skill } from "../types.js";
import { readFileSync } from "node:fs";
import path from "node:path";

const inputSchema = z.object({
  tutorialId: z.string().describe("ID del tutorial visual (ej: 'create-pipeline')"),
});

export const showVisualTutorial: Skill = {
  name: "show_visual_tutorial",
  description: "Muestra un tutorial paso a paso con capturas reales de GHL.",
  inputSchema,
  requiredScopes: [],
  requiredRole: "any",
  confirmBeforeWrite: false,
  async execute(_ctx, input) {
    try {
      const manifestPath = path.resolve(process.cwd(), "../../apps/web/public/visual-mapping/manifest.json");
      const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
      for (const cat of manifest.categories || []) {
        for (const t of cat.tutorials || []) {
          if (t.id === input.tutorialId) return { ok: true, data: { tutorial: t, category: cat.label } };
        }
      }
      return { ok: false, error: `Tutorial '${input.tutorialId}' no encontrado` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
};

export const skills = [showVisualTutorial];
```

Registrar en `skills/index.ts` (`internal/visual_tutorial.js`).

#### Microtarea T-14B.3 — Captura de screenshots [L1, manual]

**Esto es trabajo manual / curatorial** (no de IA): Mario o un humano debe entrar a una sub-cuenta GHL y tomar capturas siguiendo el flujo de cada categoría. Smaller models pueden ayudar a:
- Generar el `manifest.json` después de subir las imágenes
- Mantener naming consistente (NN-descripcion.png)
- Optimizar tamaños (recomendado: <200KB cada PNG, usar tinypng o similar)

#### Microtarea T-14B.4 — UI tutorial viewer [L2]

**File nuevo**: `apps/web/src/app/admin/tutorials/page.tsx`

Lista todos los tutoriales del manifest, permite previewar y editar la metadata. Solo internos.

---

### BLOQUE C — pgvector para producción [L3, optional]

**Contexto**: D-11 establece que prod usa pgvector mientras dev usa SQLite FTS5. Hoy solo `store-fts.ts` está implementado. Para deploy a Postgres real, falta `store-pgvector.ts`.

**Pre-requisito**: instancia Postgres con extensión pgvector instalada.

#### Microtarea T-14C.1 — `store-pgvector.ts` [L3 — Opus o Sonnet senior]

**File nuevo**: `packages/core/src/learning/store-pgvector.ts`

Implementar la interfaz `LessonStore` (definida en `learning/types.ts`) usando:
- Cliente Postgres (`postgres` o `pg` package — humano debe aprobar instalación)
- Embeddings de Gemini `text-embedding-004` (768 dims)
- Schema:
  ```sql
  CREATE EXTENSION IF NOT EXISTS vector;
  CREATE TABLE lesson_approved (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    problem TEXT NOT NULL,
    /* ... mismos campos que SQLite ... */
    embedding VECTOR(768)
  );
  CREATE INDEX ON lesson_approved USING ivfflat (embedding vector_cosine_ops);
  ```
- Búsqueda: `ORDER BY embedding <=> $query_embedding LIMIT topK`

**Critical**: la interfaz pública debe ser idéntica a `createFtsLessonStore`, así `core-bridge.ts` solo cambia la fábrica según `process.env.LESSON_STORE`.

#### Microtarea T-14C.2 — Switch en core-bridge [L2]

**File**: `apps/web/src/lib/core-bridge.ts`

Agregar:
```ts
function makeLessonStore() {
  const driver = process.env.LESSON_STORE || "fts";
  if (driver === "pgvector") {
    return createPgVectorLessonStore({ databaseUrl: process.env.POSTGRES_URL! });
  }
  return createFtsLessonStore(getSqliteHandle());
}
```

Pasar al `createAgentRuntime({ lessonStore: makeLessonStore() })` (hoy se omite — se está perdiendo el RAG).

---

## 🔍 Cómo ejecutar este plan

| Bloque | Complejidad | Owner sugerido | Orden |
|---|---|---|---|
| A.1 (smoke runner) | L2 | Sonnet | Primero — desbloquea diagnóstico |
| A.2 (dashboard) | L2 | Sonnet | Después de A.1 |
| A.3 (CI) | L1 | Haiku, si aplica | Opcional |
| B.1 (manifest) | L1 | Haiku | Independiente |
| B.2 (skill) | L2 | Sonnet | Después de B.1 |
| B.3 (capturas) | manual | Mario | Bloquea B.2 funcional |
| B.4 (UI) | L2 | Sonnet | Independiente |
| C.1 (pgvector) | L3 | Opus o Sonnet senior | Después de validar Postgres |
| C.2 (switch) | L2 | Sonnet | Después de C.1 |

## ⚠️ Restricciones

- Smoke test NUNCA debe ejecutar skills con `confirmBeforeWrite=true` sin un flag explícito (`--allow-writes`). Por defecto solo lecturas.
- El smoke debe correr contra una sub-cuenta DEDICADA de prueba, no la de producción de un cliente.
- Los archivos de visual-mapping deben quedar en `apps/web/public/` (servidos como assets estáticos).

## 📦 Definition of Done

**Bloque A**:
- [ ] `npm run smoke` ejecutable desde `packages/core/`
- [ ] Genera `smoke-results.json`
- [ ] Dashboard `/admin/health` muestra resultados

**Bloque B**:
- [ ] `manifest.json` con al menos 3 tutoriales completos
- [ ] Skill `show_visual_tutorial` registrada
- [ ] UI tutorial viewer funcional

**Bloque C** (opcional):
- [ ] `createPgVectorLessonStore()` implementado y testeado
- [ ] `core-bridge.ts` switchea entre FTS y pgvector según env
- [ ] El runtime usa el lesson store (RAG injection ya cableado)

---

*Esta fase mezcla mecánica (B), integración (A) y arquitectura (C). Distribuir según capacidad disponible.*
