# PHASE 15 — Bug Fixes Identificados en Audit

> **Estado**: 📋 lista para ejecutar
> **Predecesoras**: Fase 13 + Fase 14 (con caveats)
> **Owner sugerido**: L1 (Haiku) para mecánica, L2 (Sonnet) para UI con interacción
> **Origen**: audit crítico de Opus 2026-05-05

---

## 🎯 Contexto

Las fases 13 y 14 fueron ejecutadas por modelos pequeños y dejaron 6 bugs concretos identificados en audit. Cada microtarea tiene **file path exacto, descripción del problema, fix sugerido y criterio de aceptación**. No requiere leer todo el código — la microtarea es ejecutable en aislamiento.

**Lo que YA arregló Opus (no tocar)**:
- ✅ `store-pgvector.ts`: 5 ocurrencias de `any` → tipadas con `LessonCandidateRow` / `LessonApprovedRow`
- ✅ `store-pgvector.ts`: agregado método `close()` para pool lifecycle
- ✅ `core-bridge.ts`: 2 ocurrencias de `any` (`cachedLessonStore`, `getLessonStore()`) → tipadas con `LessonStore`
- ✅ `admin/page.tsx`: `useState<any>` → `useState<AdminStats | null>` con interface explícita
- ✅ `orchestration/router.ts`: `(err: any)` → `(err: unknown)` + null safety en `keys[0]`
- ✅ `agent_router` skill registrado en `allFormalSkills` (estaba huérfano)
- ✅ `docs/skills_migration_status.md` regenerado (eliminada columna "bridge", reflejado estado real)

---

## 📋 Microtareas pendientes

### T-15.1 [L1] — Completar imágenes faltantes en visual-mapping

**Archivo**: `apps/web/public/visual-mapping/manifest.json`

**Problema**: el manifest declara paths de imágenes (ej: `/visual-mapping/pipelines/01-menu.png`) pero el directorio solo tiene 3 PNGs root (`dashboard.png`, `pipelines.png`, `manifest.json`). La skill `show_visual_tutorial` devolverá rutas a archivos inexistentes → tutoriales rotos.

**Fix opción A (rápida)**: actualizar `manifest.json` para que apunte a los PNGs que SÍ existen.
- Editar `manifest.json` y reemplazar paths como `/visual-mapping/pipelines/01-menu.png` por `/visual-mapping/pipelines.png` (placeholder).
- Marcar cada step con `caption` honesto (ej: "Captura placeholder — pendiente de actualizar con imagen real").

**Fix opción B (correcta)**: crear los archivos placeholder reales.
- Crear estructura `apps/web/public/visual-mapping/pipelines/`, `apps/web/public/visual-mapping/workflows/`, etc.
- Para cada path declarado: crear un PNG placeholder (puede ser una imagen genérica con el caption).
- Recomendado: instalar `sharp` o usar `canvas` y un script `scripts/generate-placeholder-images.ts` que genere imágenes con el caption escrito en ellas.

**Criterio de aceptación**:
- Acceder a cada `image` path del manifest devuelve un PNG válido (no 404).
- Verificación: `node -e "const m = require('./apps/web/public/visual-mapping/manifest.json'); m.categories.flatMap(c => c.tutorials.flatMap(t => t.steps.map(s => s.image))).forEach(p => console.log(require('fs').existsSync('./apps/web/public' + p) ? '✅' : '❌', p))"`

---

### T-15.2 [L2] — Botones Edit/Delete en customs en página /snapshots

**Archivo**: `apps/web/src/app/snapshots/page.tsx`

**Problema**: El plan original de PHASE-13 (T-13D.1) requería que los snapshots con `kind === "custom"` muestren botón "Editar" → `/snapshots/<id>/edit` y "Eliminar" → DELETE `/api/snapshots/<id>`. Hoy todos los snapshots (base y custom) muestran el mismo "Ver Detalles" + "Instalar".

**Fix**:
1. En la card de cada snapshot, condicionar los botones por `s.kind`:
   ```tsx
   {s.kind === "custom" && (
     <>
       <Button
         variant="outline"
         size="sm"
         onClick={() => router.push(`/snapshots/${encodeURIComponent(s.id)}/edit`)}
       >
         <Pencil className="w-3 h-3 mr-1" />
         Editar
       </Button>
       <Button
         variant="outline"
         size="sm"
         className="text-red-600 hover:text-red-700"
         onClick={() => handleDelete(s.id)}
       >
         <Trash2 className="w-3 h-3 mr-1" />
         Eliminar
       </Button>
     </>
   )}
   ```
2. Implementar `handleDelete`:
   ```tsx
   async function handleDelete(id: string) {
     if (!confirm("¿Eliminar este snapshot personalizado? Esta acción no se puede deshacer.")) return;
     const res = await fetch(`/api/snapshots/${encodeURIComponent(id)}`, { method: "DELETE" });
     if (res.ok) {
       // Re-fetch list
       window.location.reload();
     } else {
       const data = await res.json().catch(() => ({}));
       alert(`Error al eliminar: ${data.error || res.status}`);
     }
   }
   ```
3. Importar `Pencil`, `Trash2` de `lucide-react`.

**Criterio de aceptación**:
- Customs muestran botones Editar/Eliminar; base solo muestra "Ver Detalles" + "Instalar".
- Click en Editar redirige a `/snapshots/<id>/edit` con el ID URL-encoded.
- Click en Eliminar pide confirmación y elimina (DELETE endpoint ya existe en `/api/snapshots/[id]/route.ts`).

---

### T-15.3 [L1] — Rate limit en POST /api/admin/smoke

**Archivo**: `apps/web/src/app/api/admin/smoke/route.ts`

**Problema**: el endpoint dispara `child_process.spawn` para correr `npm run smoke`. Sin rate limit, múltiples clicks podrían lanzar varios procesos en paralelo y agotar la API GHL de prueba.

**Fix**: rate limit in-memory simple basado en `lastRunAt`. Cooldown de 30s entre invocaciones.

```ts
let lastRunAt: number | null = null;
const COOLDOWN_MS = 30_000;

export async function POST(req: Request) {
  // ...auth check existente...

  if (lastRunAt && Date.now() - lastRunAt < COOLDOWN_MS) {
    const waitSec = Math.ceil((COOLDOWN_MS - (Date.now() - lastRunAt)) / 1000);
    return NextResponse.json(
      { error: `Otro smoke en proceso. Esperá ${waitSec}s antes de relanzar.` },
      { status: 429 },
    );
  }
  lastRunAt = Date.now();

  // ...spawn existente...
}
```

**Criterio de aceptación**:
- Click 2 veces seguidas: el 2do click devuelve 429 con mensaje claro.
- Después de 30s desde la última ejecución, vuelve a permitir.

---

### T-15.4 [L2] — Crear /admin/tutorials/page.tsx

**Archivo nuevo**: `apps/web/src/app/admin/tutorials/page.tsx`

**Problema**: T-14B.4 quedó sin implementar. Sin esta página, no hay forma de auditar visualmente el manifest.json desde la UI.

**Fix**: página simple con:
1. Fetch a `/api/admin/tutorials` (NUEVO — crear también).
2. Lista de categorías → tutoriales → steps.
3. Para cada step: render de la imagen + caption editable.
4. Botón "Guardar" persiste cambios en `manifest.json` vía POST.

**Endpoint nuevo** `apps/web/src/app/api/admin/tutorials/route.ts`:
```ts
import { NextResponse } from "next/server";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getAuthedSession, AuthError, handleAuthError } from "@/lib/auth-guard";

const MANIFEST_PATH = path.resolve(process.cwd(), "public/visual-mapping/manifest.json");

export async function GET() {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") throw new AuthError("Solo internos", 403);
    const raw = readFileSync(MANIFEST_PATH, "utf-8");
    return NextResponse.json(JSON.parse(raw));
  } catch (e) {
    if (e instanceof AuthError) return handleAuthError(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") throw new AuthError("Solo internos", 403);
    const body = await req.json();
    // Validación mínima — el manifest debe tener categories array
    if (!body || !Array.isArray(body.categories)) {
      return NextResponse.json({ error: "manifest inválido" }, { status: 400 });
    }
    body.updatedAt = new Date().toISOString();
    writeFileSync(MANIFEST_PATH, JSON.stringify(body, null, 2), "utf-8");
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return handleAuthError(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 });
  }
}
```

**Criterio de aceptación**:
- Acceder `/admin/tutorials` con role=internal muestra lista del manifest actual.
- Editar un caption + guardar → re-fetch muestra el cambio.
- Acceder con role=client → 403 (rewrite a /403 vía middleware o NextResponse).

---

### T-15.5 [L1] — Limpiar console.log de debug en snapshot-loader.ts

**Archivo**: `apps/web/src/lib/snapshot-loader.ts:36`

**Problema**: línea agregada para debug:
```ts
console.log("[snapshot-loader] Catalog path:", path);
```
Está en el hot path — corre en cada request a /api/snapshots/*. Spam de logs en prod.

**Fix**: eliminar la línea. La función queda:
```ts
function getCatalogDir(): string {
  return resolve(process.cwd(), "../../packages/core/src/skills/snapshots/catalog");
}
```

**Criterio de aceptación**:
- `console.log` eliminado.
- Tests/typecheck siguen pasando.

---

### T-15.6 [L1] — Script validate-visual-mapping

**Archivo nuevo**: `scripts/validate-visual-mapping.ts` (en raíz del repo o en `apps/web/scripts/`)

**Problema**: no hay forma automática de detectar drift entre el manifest.json y los archivos reales. Si alguien edita el manifest pero olvida agregar la imagen, el bug solo aparece en runtime cuando un usuario abre el tutorial.

**Fix**: script que lee el manifest y verifica que cada path existe.

```ts
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const MANIFEST_PATH = path.resolve(process.cwd(), "apps/web/public/visual-mapping/manifest.json");
const PUBLIC_DIR = path.resolve(process.cwd(), "apps/web/public");

const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf-8")) as {
  categories: Array<{ tutorials: Array<{ steps: Array<{ image: string }> }> }>;
};

const errors: string[] = [];
for (const cat of manifest.categories || []) {
  for (const tut of cat.tutorials || []) {
    for (const step of tut.steps || []) {
      const fullPath = path.join(PUBLIC_DIR, step.image);
      if (!existsSync(fullPath)) {
        errors.push(`❌ Faltante: ${step.image}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error("Visual mapping validation FAILED:");
  errors.forEach((e) => console.error("  " + e));
  process.exit(1);
}
console.log(`✅ Visual mapping OK: todos los paths del manifest existen como archivos.`);
```

**Agregar script** a `package.json` raíz:
```json
{
  "scripts": {
    "validate:visual": "tsx scripts/validate-visual-mapping.ts"
  }
}
```

**Criterio de aceptación**:
- `npm run validate:visual` exit code 0 si todo está OK.
- Exit code 1 si hay paths faltantes, con lista clara.
- Idealmente: ejecutar este script en CI antes de cada merge a main.

---

## 🔍 Cómo ejecutar

| Microtarea | Owner sugerido | Tiempo estimado | Dependencias |
|---|---|---|---|
| T-15.1 | L1 (Haiku) o humano | 30 min (opción A) / 2h (opción B) | Decidir A vs B con Mario |
| T-15.2 | L2 (Sonnet) | 30 min | Ninguna |
| T-15.3 | L1 | 15 min | Ninguna |
| T-15.4 | L2 | 1h | Ninguna |
| T-15.5 | L1 | 5 min | Ninguna |
| T-15.6 | L1 | 30 min | Ninguna |

## ⚠️ Restricciones

- **NO** modificar archivos que Opus ya arregló (lista al inicio del doc).
- **NO** introducir `any` nuevos.
- Mantener `npm run typecheck` verde después de cada microtarea.

## 📦 Definition of Done

- [ ] Las 6 microtareas completadas
- [ ] `npm run typecheck` verde
- [ ] `npm run validate:visual` (T-15.6) corre sin errores
- [ ] `/admin/tutorials` accesible y funcional (T-15.4)
- [ ] Click en Edit/Delete de un custom snapshot funciona (T-15.2)
