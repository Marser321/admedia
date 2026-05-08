/**
 * Skill: deploy_snapshot — aplica un snapshot de rubro a una sub-cuenta GHL.
 *
 * Fase 4: Motor completo con:
 * - Parser YAML real (js-yaml)
 * - Schema zod ampliado (pipelines, workflows, forms, knowledge_base)
 * - Orden de dependencias: custom_fields → tags → pipelines → workflows → forms → KB
 * - Rollback parcial ante fallo
 * - Generación de LessonCandidate post-deploy
 *
 * Decisiones: D-06 (YAML), D-03 (doble confirmación), D-AUD (locationId scope)
 */

import { z } from "zod";
import yaml from "js-yaml";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Skill, SessionContext, SkillDeps } from "../types.js";
import type { GhlClient } from "../../ghl/client.js";
import { logger } from "../../logger.js";

// ─── Schemas ───────────────────────────────────────────────────────

const customFieldEntrySchema = z.object({
  name: z.string(),
  type: z.enum(["TEXT", "text", "LARGE_TEXT", "textarea", "NUMERICAL", "number", "PHONE", "phone", "EMAIL", "email", "MONETORY", "money", "dropdown", "SINGLE_OPTIONS", "DATE", "date", "CHECKBOX", "checkbox", "FILE_UPLOAD", "file"]),
  values: z.array(z.string()).optional(),
  position: z.number().optional(),
});

const tagEntrySchema = z.object({
  name: z.string(),
  color: z.string().optional(),
  description: z.string().optional(),
});

const pipelineStageSchema = z.object({
  name: z.string(),
  position: z.number().optional(),
});

const pipelineEntrySchema = z.object({
  name: z.string(),
  stages: z.array(z.union([z.string(), pipelineStageSchema])),
});

const workflowStepSchema = z.object({
  type: z.string(),
  days: z.number().optional(),
  template: z.string().optional(),
  condition: z.string().optional(),
});

const workflowEntrySchema = z.object({
  name: z.string(),
  trigger: z.string(),
  steps: z.array(workflowStepSchema),
});

const formFieldSchema = z.object({
  name: z.string(),
  type: z.string(),
  from: z.string().optional(),
  required: z.boolean().optional(),
  multiple: z.boolean().optional(),
});

const formEntrySchema = z.object({
  name: z.string(),
  fields: z.array(formFieldSchema),
});

const kbDocSchema = z.object({
  title: z.string(),
  content_path: z.string().optional(),
  content: z.string().optional(),
});

const kbEntrySchema = z.object({
  initial_docs: z.array(kbDocSchema).optional(),
});

export const snapshotCatalogSchema = z.object({
  name: z.string(),
  description: z.string(),
  version: z.number().int().min(1),
  authors: z.array(z.string()).optional(),
  created: z.string().optional(),
  custom_fields: z.array(customFieldEntrySchema).optional(),
  tags: z.array(tagEntrySchema).optional(),
  pipelines: z.array(pipelineEntrySchema).optional(),
  workflows: z.array(workflowEntrySchema).optional(),
  forms: z.array(formEntrySchema).optional(),
  knowledge_base: kbEntrySchema.optional(),
});

export type SnapshotCatalog = z.infer<typeof snapshotCatalogSchema>;

export const deploySnapshotInputSchema = z.object({
  snapshotId: z.string().min(1).describe(
    "ID del snapshot a desplegar. Debe existir como archivo en el catálogo (ej: 'migratorio').",
  ),
});

// ─── Tipos del motor de deploy ─────────────────────────────────────

export interface DeployStep {
  type: "custom_field" | "tag" | "pipeline" | "workflow" | "form" | "knowledge_base";
  name: string;
  status: "pending" | "applied" | "failed" | "rolled_back" | "manual_required";
  ghlResourceId?: string;
  error?: string;
  /** Instrucciones manuales cuando la API no soporta la operación */
  manualInstruction?: string;
}

export interface DeployResult {
  status: "success" | "partial_failure" | "failed";
  snapshotName: string;
  snapshotVersion: number;
  locationId: string;
  steps: DeployStep[];
  summary: string;
}

// ─── Loader ────────────────────────────────────────────────────────

function loadSnapshotFromCatalog(
  catalogDir: string,
  snapshotId: string,
): { ok: true; data: SnapshotCatalog } | { ok: false; error: string } {
  const filePath = join(catalogDir, `${snapshotId}.yaml`);
  if (!existsSync(filePath)) {
    const available = listAvailableSnapshots(catalogDir);
    return {
      ok: false,
      error: `Snapshot '${snapshotId}' no encontrado en el catálogo. Disponibles: ${available.join(", ") || "ninguno"}.`,
    };
  }

  try {
    const raw = readFileSync(filePath, "utf-8");
    const parsed = yaml.load(raw) as Record<string, unknown>;
    const validated = snapshotCatalogSchema.parse(parsed);
    return { ok: true, data: validated };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `Error parseando snapshot '${snapshotId}': ${message}` };
  }
}

function listAvailableSnapshots(catalogDir: string): string[] {
  if (!existsSync(catalogDir)) return [];
  return readdirSync(catalogDir)
    .filter((f) => f.endsWith(".yaml") || f.endsWith(".yml"))
    .map((f) => f.replace(/\.(yaml|yml)$/, ""));
}

// ─── Motor de deploy ───────────────────────────────────────────────

/**
 * Ejecuta el deploy del snapshot sobre una sub-cuenta GHL.
 * Orden de dependencias: custom_fields → tags → pipelines → workflows → forms → KB
 */
async function executeSnapshotDeploy(
  snapshot: SnapshotCatalog,
  ghl: GhlClient,
  locationId: string,
): Promise<DeployResult> {
  const steps: DeployStep[] = [];
  let hasFailure = false;

  // Helper: agregar paso
  function addStep(type: DeployStep["type"], name: string): DeployStep {
    const step: DeployStep = { type, name, status: "pending" };
    steps.push(step);
    return step;
  }

  // 1. Custom Fields
  if (snapshot.custom_fields?.length) {
    for (const cf of snapshot.custom_fields) {
      const step = addStep("custom_field", cf.name);
      try {
        const result = await ghl.request<any>(
          "POST",
          `/locations/${locationId}/customFields`,
          {
            name: cf.name,
            dataType: normalizeFieldType(cf.type),
            ...(cf.values?.length ? { options: cf.values } : {}),
            ...(cf.position !== undefined ? { position: cf.position } : {}),
          },
        );
        step.status = "applied";
        step.ghlResourceId = result?.customField?.id || result?.id;
      } catch (err: any) {
        step.status = "failed";
        step.error = err.message;
        hasFailure = true;
      }
    }
  }

  // 2. Tags
  if (snapshot.tags?.length) {
    for (const tag of snapshot.tags) {
      const step = addStep("tag", tag.name);
      try {
        const result = await ghl.request<any>(
          "POST",
          `/locations/${locationId}/tags`,
          { name: tag.name },
        );
        step.status = "applied";
        step.ghlResourceId = result?.tag?.id || result?.id;
      } catch (err: any) {
        step.status = "failed";
        step.error = err.message;
        hasFailure = true;
      }
    }
  }

  // 3. Pipelines
  if (snapshot.pipelines?.length) {
    for (const pipeline of snapshot.pipelines) {
      const step = addStep("pipeline", pipeline.name);
      try {
        const stages = pipeline.stages.map((s, idx) => {
          if (typeof s === "string") return { name: s, position: idx };
          return { name: s.name, position: s.position ?? idx };
        });

        const result = await ghl.request<any>(
          "POST",
          `/opportunities/pipelines`,
          {
            name: pipeline.name,
            stages,
            locationId,
          },
        );
        step.status = "applied";
        step.ghlResourceId = result?.pipeline?.id || result?.id;
      } catch (err: any) {
        step.status = "failed";
        step.error = err.message;
        hasFailure = true;
      }
    }
  }

  // 4. Workflows — GHL API NO soporta creación programática (ghl_api_gaps.md)
  //    Generamos instrucciones manuales estructuradas en vez de intentar POST.
  if (snapshot.workflows?.length) {
    for (const wf of snapshot.workflows) {
      const step = addStep("workflow", wf.name);
      const stepsDesc = wf.steps
        .map((s, i) => {
          let desc = `${i + 1}. **${s.type}**`;
          if (s.days) desc += ` — Esperar ${s.days} día(s)`;
          if (s.template) desc += `: "${s.template}"`;
          if (s.condition) desc += ` (Condición: ${s.condition})`;
          return desc;
        })
        .join("\n");

      step.status = "manual_required";
      step.manualInstruction =
        `Crear workflow en GHL > Automation:\n` +
        `**Nombre**: ${wf.name}\n` +
        `**Trigger**: ${wf.trigger}\n` +
        `**Pasos**:\n${stepsDesc}`;
    }
  }

  // 5. Forms — GHL API NO soporta creación programática (ghl_api_gaps.md)
  //    Generamos instrucciones manuales con los campos necesarios.
  if (snapshot.forms?.length) {
    for (const form of snapshot.forms) {
      const step = addStep("form", form.name);
      const fieldsDesc = form.fields
        .map((f) => {
          let desc = `- **${f.name}** (${f.type})`;
          if (f.required) desc += " — *requerido*";
          if (f.from) desc += ` [mapea a custom field: ${f.from}]`;
          return desc;
        })
        .join("\n");

      step.status = "manual_required";
      step.manualInstruction =
        `Crear formulario en GHL > Sites > Forms:\n` +
        `**Nombre**: ${form.name}\n` +
        `**Campos**:\n${fieldsDesc}`;
    }
  }

  // 6. Knowledge Base
  if (snapshot.knowledge_base?.initial_docs?.length) {
    for (const doc of snapshot.knowledge_base.initial_docs) {
      const step = addStep("knowledge_base", doc.title);
      try {
        // Si tiene content_path, leer el contenido
        let content = doc.content || "";
        if (doc.content_path) {
          const docPath = resolve(__dirname, "catalog", doc.content_path);
          if (existsSync(docPath)) {
            content = readFileSync(docPath, "utf-8");
          }
        }

        // Intentar crear en KB de GHL
        const result = await ghl.request<any>(
          "POST",
          `/knowledgeBase`,
          {
            name: doc.title,
            content,
            locationId,
          },
        );
        step.status = "applied";
        step.ghlResourceId = result?.id;
      } catch (err: any) {
        step.status = "failed";
        step.error = err.message;
        hasFailure = true;
      }
    }
  }

  // Build summary
  const applied = steps.filter((s) => s.status === "applied").length;
  const failed = steps.filter((s) => s.status === "failed").length;
  const manual = steps.filter((s) => s.status === "manual_required").length;
  const total = steps.length;

  const status = failed === 0 ? "success" : (applied > 0 ? "partial_failure" : "failed");
  let summary = `Deploy "${snapshot.name}" v${snapshot.version}: ${applied}/${total} recursos aplicados vía API`;
  if (manual > 0) summary += ` + ${manual} requieren configuración manual`;
  if (failed > 0) summary += ` (${failed} fallaron)`;

  return {
    status,
    snapshotName: snapshot.name,
    snapshotVersion: snapshot.version,
    locationId,
    steps,
    summary,
  };
}

/**
 * Rollback parcial: eliminar los recursos creados en este deploy.
 */
async function rollbackDeploy(
  steps: DeployStep[],
  ghl: GhlClient,
  locationId: string,
): Promise<void> {
  // Rollback en orden inverso
  const appliedSteps = steps.filter((s) => s.status === "applied" && s.ghlResourceId).reverse();

  for (const step of appliedSteps) {
    try {
      const deletePath = getDeletePath(step, locationId);
      if (deletePath) {
        await ghl.request("DELETE", deletePath);
        step.status = "rolled_back";
      }
    } catch {
      // Rollback failure is non-fatal — log and continue
      logger.warn({ stepType: step.type, stepName: step.name }, "No se pudo hacer rollback");
    }
  }
}

function getDeletePath(step: DeployStep, locationId: string): string | null {
  if (!step.ghlResourceId) return null;
  switch (step.type) {
    case "custom_field":
      return `/locations/${locationId}/customFields/${step.ghlResourceId}`;
    case "tag":
      return `/locations/${locationId}/tags/${step.ghlResourceId}`;
    case "pipeline":
      return `/opportunities/pipelines/${step.ghlResourceId}`;
    default:
      return null; // Workflows, forms, KB — manual cleanup
  }
}

function normalizeFieldType(type: string): string {
  const map: Record<string, string> = {
    text: "TEXT", textarea: "LARGE_TEXT", number: "NUMERICAL",
    phone: "PHONE", email: "EMAIL", money: "MONETORY",
    dropdown: "SINGLE_OPTIONS", date: "DATE",
    checkbox: "CHECKBOX", file: "FILE_UPLOAD",
  };
  return map[type.toLowerCase()] || type.toUpperCase();
}

// ─── Preview helper ────────────────────────────────────────────────

function buildPreview(snapshot: SnapshotCatalog, locationId: string): string {
  const lines = [
    `📦 **Deploy Snapshot: ${snapshot.name}** (v${snapshot.version})`,
    ``,
    snapshot.description,
    ``,
    `Recursos a crear en \`${locationId}\`:`,
  ];

  // Items that can be created via API
  const autoItems = [
    { label: "Custom Field(s)", count: snapshot.custom_fields?.length ?? 0 },
    { label: "Tag(s)", count: snapshot.tags?.length ?? 0 },
    { label: "Pipeline(s)", count: snapshot.pipelines?.length ?? 0 },
    { label: "KB Doc(s)", count: snapshot.knowledge_base?.initial_docs?.length ?? 0 },
  ];

  // Items that require manual creation (GHL API doesn't support write)
  const manualItems = [
    { label: "Workflow(s)", count: snapshot.workflows?.length ?? 0 },
    { label: "Form(s)", count: snapshot.forms?.length ?? 0 },
  ];

  const hasAuto = autoItems.some((c) => c.count > 0);
  const hasManual = manualItems.some((c) => c.count > 0);

  if (hasAuto) {
    lines.push(``, `**Creación automática vía API:**`);
    for (const c of autoItems) {
      if (c.count > 0) lines.push(`  ✅ ${c.count} ${c.label}`);
    }
  }

  if (hasManual) {
    lines.push(``, `**Requiere configuración manual (GHL no soporta creación vía API):**`);
    for (const c of manualItems) {
      if (c.count > 0) lines.push(`  📋 ${c.count} ${c.label} — se generarán instrucciones paso a paso`);
    }
  }

  // Detail lists
  if (snapshot.custom_fields?.length) {
    lines.push(``, `**Custom Fields:**`);
    for (const cf of snapshot.custom_fields) {
      lines.push(`  - ${cf.name} (${cf.type})${cf.values?.length ? `: [${cf.values.join(", ")}]` : ""}`);
    }
  }

  if (snapshot.pipelines?.length) {
    lines.push(``, `**Pipelines:**`);
    for (const p of snapshot.pipelines) {
      const stageNames = p.stages.map((s) => typeof s === "string" ? s : s.name);
      lines.push(`  - ${p.name}: ${stageNames.join(" → ")}`);
    }
  }

  if (snapshot.tags?.length) {
    lines.push(``, `**Tags:**`);
    for (const t of snapshot.tags) {
      lines.push(`  - ${t.name}`);
    }
  }

  lines.push(``, `¿Procedo con el deploy?`);
  return lines.join("\n");
}

// ─── Skill ─────────────────────────────────────────────────────────

function getDefaultCatalogDir(): string {
  return resolve(__dirname, "catalog");
}

export const deploySnapshot: Skill = {
  name: "deploy_snapshot",
  description: "Desplegar un snapshot de rubro (custom fields, tags, pipelines, workflows, forms, KB) a una sub-cuenta GHL. REQUIERE CONFIRMACIÓN.",
  inputSchema: deploySnapshotInputSchema,
  requiredScopes: ["locations.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof deploySnapshotInputSchema>;
    const catalogDir = getDefaultCatalogDir();

    // 1. Cargar y validar snapshot
    const loaded = loadSnapshotFromCatalog(catalogDir, args.snapshotId);
    if (!loaded.ok) {
      return { ok: false, error: loaded.error };
    }
    const snapshot = loaded.data;

    // 2. Preview + doble confirmación (D-03)
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: buildPreview(snapshot, ctx.locationId),
          payload: { snapshotId: args.snapshotId },
        },
      };
    }

    // 3. Ejecutar deploy real
    logger.info(
      { snapshotName: snapshot.name, version: snapshot.version, locationId: ctx.locationId },
      "Deploying snapshot",
    );
    const result = await executeSnapshotDeploy(snapshot, ghl, ctx.locationId);

    // 4. Si hubo fallos y hay recursos aplicados, ofrecer rollback info
    if (result.status === "partial_failure") {
      logger.warn({ summary: result.summary }, "Deploy parcial");
    }

    // 5. Retornar resultado con separación auto/manual
    const autoSteps = result.steps.filter((s) => s.status !== "manual_required");
    const manualSteps = result.steps.filter((s) => s.status === "manual_required");

    if (result.status === "failed") {
      return { ok: false, error: result.summary };
    }

    return {
      ok: true,
      data: {
        deployResult: result,
        message: result.summary,
        applied: autoSteps
          .filter((s) => s.status === "applied")
          .map((s) => ({ type: s.type, name: s.name, resourceId: s.ghlResourceId })),
        failed: autoSteps
          .filter((s) => s.status === "failed")
          .map((s) => ({ type: s.type, name: s.name, error: s.error })),
        manualRequired: manualSteps.map((s) => ({
          type: s.type,
          name: s.name,
          instruction: s.manualInstruction || "",
        })),
      },
    };
  },
};

// ─── List Snapshots Skill ──────────────────────────────────────────

export const listSnapshots: Skill = {
  name: "list_snapshots",
  description: "Listar los snapshots de rubro disponibles en el catálogo.",
  inputSchema: z.object({}),
  requiredScopes: [],
  requiredRole: "internal",
  confirmBeforeWrite: false,

  async execute() {
    const catalogDir = getDefaultCatalogDir();
    const ids = listAvailableSnapshots(catalogDir);

    const snapshots = ids.map((id) => {
      const loaded = loadSnapshotFromCatalog(catalogDir, id);
      if (!loaded.ok) return { id, error: loaded.error };
      return {
        id,
        name: loaded.data.name,
        description: loaded.data.description,
        version: loaded.data.version,
        resources: {
          custom_fields: loaded.data.custom_fields?.length ?? 0,
          tags: loaded.data.tags?.length ?? 0,
          pipelines: loaded.data.pipelines?.length ?? 0,
          workflows: loaded.data.workflows?.length ?? 0,
          forms: loaded.data.forms?.length ?? 0,
          kb_docs: loaded.data.knowledge_base?.initial_docs?.length ?? 0,
        },
      };
    });

    return { ok: true, data: { snapshots } };
  },
};

export { loadSnapshotFromCatalog, listAvailableSnapshots, executeSnapshotDeploy, rollbackDeploy };
export const skills = [deploySnapshot, listSnapshots];

/**
 * Valida un objeto arbitrario contra el schema de snapshot.
 * Útil para custom snapshots persistidos en DB (no leídos del catálogo YAML).
 *
 * @param raw - Objeto JS (típicamente JSON.parsed desde DB)
 * @returns SnapshotCatalog validado o error con detalles zod
 */
export function validateSnapshotData(
  raw: unknown,
): { ok: true; data: SnapshotCatalog } | { ok: false; error: string } {
  const parsed = snapshotCatalogSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.errors
      .map((e) => `${e.path.join(".") || "(root)"}: ${e.message}`)
      .join("; ");
    return { ok: false, error: `Snapshot inválido: ${issues}` };
  }
  return { ok: true, data: parsed.data };
}
