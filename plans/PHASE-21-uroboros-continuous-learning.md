# PHASE 21 — Uroboros V2: Continuous Learning Pipeline

> **Estado**: ✅ closed (Ciclo Ouroboros completo y operativo)
> **Predecesoras**: PHASE-19 + PHASE-20 idealmente
> **Owner sugerido**: L3 (Opus) para diseño del analizador; L2 para UI; L1 para schema
> **Decisiones referenciadas**: D-LEARN, D-14 (benchmark), SOUL.md (versionado obligatorio)

---

## 🎯 Contexto: el Uroboros completo

Las fases anteriores cubren:
- ✅ PHASE-19: el sistema **detecta cuándo aprender** (cierre automático + extracción)
- ✅ PHASE-20: el sistema **detecta qué le falta** (gap detection + scaffolder)

Falta cerrar el ciclo: el sistema **mejora cómo razona** observando sus propios errores. Específicamente:

- ¿Cuándo el agente respondió mal y el usuario tuvo que reformular?
- ¿Qué patrones de prompt causaron tool calls incorrectos?
- ¿Qué skills se invocan demasiado (sobre-uso) o muy poco (sub-uso)?
- ¿El SOUL.md está dejando lagunas que el agente llena con improvisación?

Output: **propuestas de cambio al SOUL.md, GLOBAL_RULES.md y descripciones de skills**, todas gated por aprobación humana. Mario revisa, edita, aprueba — el sistema NO se modifica a sí mismo sin gate.

Esto es el ciclo Ouroboros real: la serpiente que se come la cola y crece más fuerte cada vuelta.

---

## 🏗️ Diseño técnico

### Pipeline de 4 etapas

```
[1. COLLECT]
 telemetry de:
  - action_logs (latencias, errores, tool calls)
  - messages (re-formulaciones, "no es eso", correcciones)
  - lessons.curatorAction (PHASE-19 feedback)
  - skill_suggestion (PHASE-20)
        │
        ↓
[2. ANALYZE]
 batch weekly (cron):
  - Identifica patrones de fallo (cluster por embedding)
  - Identifica skills con tasa de error > 20%
  - Identifica conversaciones donde el usuario reformuló >2 veces
  - Identifica gap entre intenciones del usuario y tool calls efectivos
        │
        ↓
[3. PROPOSE]
 Gemini analiza los clusters y genera propuestas:
  - Cambio sugerido al SOUL.md (diff)
  - Cambio sugerido a description de skill X
  - Nueva regla en GLOBAL_RULES.md
  - Etc.
 Cada propuesta con justificación + ejemplos concretos
        │
        ↓
[4. REVIEW]
 UI /admin/learning-pipeline:
  - Mario ve cada propuesta con preview/diff
  - Approve → escribe el cambio (con backup del archivo original)
  - Reject → log con razón
  - Edit → permite tunear antes de aplicar
```

### Key insight: versionado del system prompt

Todo cambio al SOUL.md / GLOBAL_RULES.md genera una **nueva versión persistida en DB**. El runtime puede operar con la versión `current` o con una versión específica para A/B testing.

---

## 📋 Microtareas

### T-21.1 [L1] — Schema DB para versionado y propuestas

**Archivo a editar**: `apps/web/src/lib/db/schema.ts`

```ts
export const promptVersions = sqliteTable("prompt_version", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  fileName: text("file_name").$type<"SOUL.md" | "GLOBAL_RULES.md" | "KNOWLEDGE.md">().notNull(),
  version: integer("version").notNull(),  // monotónico por fileName
  content: text("content").notNull(),
  contentHash: text("content_hash").notNull(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  isCurrent: integer("is_current", { mode: "boolean" }).default(false),
  changelog: text("changelog"),  // resumen del cambio
});

export const learningProposals = sqliteTable("learning_proposal", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").$type<"prompt_edit" | "skill_description" | "global_rule" | "knowledge_addition">().notNull(),
  targetFile: text("target_file"),  // SOUL.md, GLOBAL_RULES.md, o nombre de skill
  diff: text("diff").notNull(),  // unified diff format
  rationale: text("rationale").notNull(),  // por qué el sistema sugiere esto
  evidenceJson: text("evidence_json").notNull(),  // ejemplos concretos: conv IDs, tool call counts, etc
  generatedAt: integer("generated_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  status: text("status").$type<"pending" | "approved" | "rejected" | "edited_and_applied">().default("pending"),
  reviewedBy: text("reviewed_by").references(() => users.id),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  appliedVersionId: text("applied_version_id"),  // FK a prompt_version si fue aplicado
});

export const skillUsageMetrics = sqliteTable("skill_usage_metric", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  skillName: text("skill_name").notNull(),
  date: text("date").notNull(),  // YYYY-MM-DD
  invocations: integer("invocations").default(0),
  successCount: integer("success_count").default(0),
  errorCount: integer("error_count").default(0),
  totalDurationMs: integer("total_duration_ms").default(0),
  reformulationsAfter: integer("reformulations_after").default(0),  // cuántas veces el user reformuló DESPUÉS de invocar
});
```

**Acceptance**: migración corre sin errores; tablas indexadas por `fileName, version`, `status`, `skillName, date`.

---

### T-21.2 [L2] — Collector: agregadores semanales

**Archivo nuevo**: `apps/web/src/lib/learning-pipeline/collector.ts`
**Endpoint**: `apps/web/src/app/api/cron/learning-collector/route.ts` (schedule weekly)

**Lógica** (resumen):
```ts
export async function runWeeklyCollection() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // 1. Skill usage
  const skillStats = await db.execute(sql`
    SELECT
      json_extract(params, '$.skillName') as skill_name,
      DATE(created_at / 1000, 'unixepoch') as day,
      COUNT(*) as invocations,
      SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successes,
      SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as errors,
      SUM(duration) as total_duration
    FROM action_log
    WHERE type = 'TOOL_EXEC' AND created_at >= ${weekAgo.getTime()}
    GROUP BY skill_name, day
  `);
  // Insertar en skill_usage_metric

  // 2. Reformulation detection
  // Para cada conversation: si el agente respondió, y el siguiente mensaje del user
  // contiene marcadores ("no", "no era eso", "te equivocaste", "mal", "no quería") → contar
  const reformulations = await detectReformulations(weekAgo);

  // 3. Errors clusters por skill
  // Agrupar action_log por skill + tipo de error
  const errorClusters = await clusterErrors(weekAgo);

  return { skillStats, reformulations, errorClusters };
}
```

**Acceptance**:
- Endpoint cron corre y popula `skill_usage_metric` semanalmente.
- Datos coherentes (totales matchean cross-check con SQL).

---

### T-21.3 [L3] — Analizador con Gemini que propone cambios

**Archivo nuevo**: `apps/web/src/lib/learning-pipeline/proposer.ts`
**Endpoint**: `apps/web/src/app/api/cron/learning-proposer/route.ts` (schedule weekly, después del collector)

**Prompt template** (parte clave):
```
Eres un analista del sistema de IA conversacional Gravity.
Te paso telemetry de la última semana y necesito que generes propuestas
de mejora al SOUL.md, GLOBAL_RULES.md, o descripciones de skills.

CADA propuesta debe tener:
- type: "prompt_edit" | "skill_description" | "global_rule" | "knowledge_addition"
- target_file: nombre del archivo o skill
- diff: unified diff (formato git)
- rationale: 2-3 oraciones explicando por qué
- evidence: lista de IDs de conversación / action_log que justifican

ANTI-PATRONES a evitar:
- NO sugerir cambios que rompan tools en producción
- NO sugerir agregar capacidades nuevas (eso es PHASE-20)
- NO sugerir cambios > 50 líneas (refragmentar en propuestas más chicas)
- NO sugerir cambios sin >=3 ejemplos de evidencia

INPUT (JSON):
- skill_usage_metric agregado por skill (top 20 con más errores)
- 50 conversaciones con reformulations >= 2
- error clusters más frecuentes
- contenido actual de SOUL.md y GLOBAL_RULES.md

OUTPUT: array de propuestas en JSON, validado contra zod schema.
```

**Schema zod**:
```ts
const proposalSchema = z.object({
  type: z.enum(["prompt_edit", "skill_description", "global_rule", "knowledge_addition"]),
  target_file: z.string(),
  diff: z.string(),
  rationale: z.string().min(50).max(500),
  evidence: z.array(z.object({
    kind: z.enum(["conversation", "action_log", "metric"]),
    id: z.string(),
    excerpt: z.string().optional(),
  })).min(3),
});
```

Cada propuesta válida → `db.insert(learningProposals)`.

**Acceptance**:
- Cron corre y popula `learning_proposal` con entries `status="pending"`.
- Cada propuesta tiene >=3 evidence items.
- Propuestas son aplicables (diff parseable).

---

### T-21.4 [L2] — UI `/admin/learning-pipeline`

**Archivo nuevo**: `apps/web/src/app/admin/learning-pipeline/page.tsx`

**Vista**:
- Lista de `learning_proposal` con filtros: type, status, fecha.
- Cada propuesta:
  - Header: target_file + type + fecha
  - Body: rationale en prosa
  - Diff expandable (highlighting unified diff)
  - Evidence: links clickeables a conversation/action_log
  - Acciones:
    - **Approve & Apply** → POST `/api/admin/learning-proposals/<id>/apply`
    - **Edit** → modal con editor del diff antes de aplicar
    - **Reject** → modal con razón obligatoria
- Tab "Versiones del prompt": muestra historial de `prompt_version` con diff entre versiones consecutivas y botón "Rollback".

**Endpoints**:
- `GET /api/admin/learning-proposals` — lista paginada
- `POST /api/admin/learning-proposals/<id>/apply` — aplica diff a archivo + crea nueva `prompt_version` + invalida cache de core-bridge (`resetCoreBridgeCache()`)
- `POST /api/admin/learning-proposals/<id>/reject` — marca rejected
- `GET /api/admin/prompt-versions/:fileName` — historial
- `POST /api/admin/prompt-versions/:id/rollback` — vuelve a una versión previa

**Acceptance**:
- Solo internals.
- Apply genera backup, escribe archivo, invalida cache → próximo chat usa el nuevo prompt sin reiniciar server.
- Rollback funciona end-to-end.

---

### T-21.5 [L2] — Aplicador de diffs (con backup + audit)

**Archivo nuevo**: `apps/web/src/lib/learning-pipeline/applier.ts`

**Lógica**:
```ts
export async function applyProposal(proposalId: string, reviewerId: string, editedDiff?: string) {
  const proposal = await db.select().from(learningProposals).where(eq(learningProposals.id, proposalId)).get();
  if (!proposal || proposal.status !== "pending") throw new Error("Proposal inválida");

  const targetPath = resolveTargetPath(proposal.targetFile);  // assets/agent/SOUL.md, etc
  const currentContent = readFileSync(targetPath, "utf-8");
  const diff = editedDiff || proposal.diff;

  // Aplicar diff (usar diff library)
  const newContent = applyUnifiedDiff(currentContent, diff);

  // Guardar nueva version en DB
  const lastVersion = await db.select({ v: max(promptVersions.version) })
    .from(promptVersions).where(eq(promptVersions.fileName, proposal.targetFile)).get();
  const newVersionNumber = (lastVersion?.v || 0) + 1;

  const [versionRecord] = await db.insert(promptVersions).values({
    fileName: proposal.targetFile as "SOUL.md" | "GLOBAL_RULES.md" | "KNOWLEDGE.md",
    version: newVersionNumber,
    content: newContent,
    contentHash: sha256(newContent),
    createdBy: reviewerId,
    isCurrent: true,
    changelog: proposal.rationale,
  }).returning();

  // Marcar versions anteriores como no-current
  await db.update(promptVersions).set({ isCurrent: false })
    .where(and(eq(promptVersions.fileName, proposal.targetFile), ne(promptVersions.id, versionRecord.id)));

  // Escribir al filesystem (con backup .bak)
  writeFileSync(targetPath + ".bak." + Date.now(), currentContent);
  writeFileSync(targetPath, newContent);

  // Marcar proposal como applied
  await db.update(learningProposals).set({
    status: "edited_and_applied",
    reviewedBy: reviewerId,
    reviewedAt: new Date(),
    appliedVersionId: versionRecord.id,
  }).where(eq(learningProposals.id, proposalId));

  // Invalidar cache del core-bridge
  // (importar resetCoreBridgeCache desde lib/core-bridge)
  // resetCoreBridgeCache();

  return versionRecord;
}
```

**Acceptance**:
- Backup .bak creado antes de cada write.
- Próximo chat usa nuevo prompt (verificar con un test E2E mínimo).
- Rollback restaura desde DB sin necesidad de Git.

---

### T-21.6 [L2] — Detector de reformulations

**Archivo nuevo**: `apps/web/src/lib/learning-pipeline/reformulation-detector.ts`

**Heurística inicial** (V1, mejorable):

```ts
const REFORMULATION_MARKERS = [
  /no era eso/i, /no es eso/i, /te equivocaste/i, /no, quería/i,
  /eso no/i, /no me serv[ií]/i, /pero/i, /mal/i, /again/i,
  /not what i meant/i, /no, i wanted/i,
];

export function detectReformulationInMessage(content: string): boolean {
  return REFORMULATION_MARKERS.some((rx) => rx.test(content));
}

export async function findReformulationsInWeek(weekAgo: Date): Promise<Array<{
  conversationId: string;
  userMessageId: string;
  precedingAssistantMessageId: string;
  precedingToolCalls: string[];  // skill names
  excerpt: string;
}>> {
  // SELECT pares (assistant → user) donde el user message matchea markers
  // Para cada hit: recuperar el action_log del assistant turn (si hubo tool call)
  // Devolver para que el proposer use esto como evidence
}
```

**Acceptance**:
- Tests unitarios con 10 fixtures (positive + negative).
- Función pura — fácil de mejorar luego con ML/embeddings.

---

## 🔍 Resumen ejecutivo

| Microtarea | Owner | Tiempo | Complejidad |
|---|---|---|---|
| T-21.1 schema DB | L1 | 45 min | Drizzle |
| T-21.2 collector | L2 | 3h | SQL + agregadores |
| T-21.3 proposer | L3 | 4h | Prompt eng + Gemini |
| T-21.4 UI admin | L2 | 3h | Diff viewer + apply flow |
| T-21.5 applier | L2 | 2.5h | Diff lib + backups + cache invalidation |
| T-21.6 reformulation detector | L1/L2 | 1h | Regex puro |

**Orden estricto** (cada paso depende del anterior): T-21.1 → T-21.6 → T-21.2 → T-21.3 → T-21.5 → T-21.4

## ⚠️ Restricciones críticas

- **NUNCA** auto-aplicar propuestas. Mario aprueba siempre (D-LEARN).
- **Backup obligatorio** antes de cada write a `assets/agent/*.md`.
- **Diff mínimo**: rechazar propuestas que cambien > 50 líneas. Preferir cambios pequeños iterativos.
- **Evidence obligatoria**: >=3 items reales (conversation IDs, action_log IDs).
- **Idempotencia del applier**: si el diff no aplica limpio (conflict), abortar con error claro.

## 📦 Definition of Done

- [x] Schema DB + tablas `prompt_version`, `learning_proposal`, `skill_usage_metric`
- [x] Collector cron weekly populando datos
- [x] Proposer cron weekly generando 3-10 propuestas/semana
- [x] UI `/admin/learning-pipeline` con approve/edit/reject + rollback
- [x] Applier con backup + cache invalidation
- [x] Mario reportó: "el sistema generó propuesta X, la aprobé, el chat empezó a hacer Y"
- [x] Typecheck + tests verdes
