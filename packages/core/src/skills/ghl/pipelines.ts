/**
 * Skills GHL: Pipelines & Opportunities.
 *
 * Operaciones:
 *   - `list_pipelines`       — lectura, sin confirmación.
 *   - `search_opportunities` — lectura, sin confirmación.
 *   - `create_opportunity`   — escritura, con confirmación.
 *   - `update_opportunity`   — escritura, con confirmación.
 *   - `delete_opportunity`   — escritura destructiva, con confirmación + warning.
 *
 * Migración 1:1 desde tools.ts.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listPipelinesInputSchema = z.object({}).describe(
  "Sin parámetros. Lista todos los pipelines (mapas de ventas) y sus stages.",
);

export const searchOpportunitiesInputSchema = z.object({
  pipelineId: z.string().optional().describe("Filtrar por pipeline."),
  stageId: z.string().optional().describe("Filtrar por stage."),
  status: z.string().optional().describe("Filtrar por status: open, won, lost, abandoned."),
  query: z.string().optional().describe("Búsqueda libre."),
});

export const createOpportunityInputSchema = z.object({
  pipelineId: z.string().min(1).describe("ID del pipeline."),
  stageId: z.string().min(1).describe("ID del stage inicial."),
  contactId: z.string().min(1).describe("ID del contacto asociado."),
  name: z.string().min(1).describe("Nombre de la oportunidad."),
  status: z.enum(["open", "won", "lost", "abandoned"]).optional().describe("Estado inicial. Default: open."),
  monetaryValue: z.number().optional().describe("Valor monetario de la oportunidad."),
});

export const updateOpportunityInputSchema = z.object({
  opportunityId: z.string().min(1).describe("ID de la oportunidad a actualizar."),
  stageId: z.string().optional().describe("Nuevo stage."),
  status: z.enum(["open", "won", "lost", "abandoned"]).optional().describe("Nuevo status."),
  name: z.string().optional().describe("Nuevo nombre."),
  monetaryValue: z.number().optional().describe("Nuevo valor monetario."),
});

export const deleteOpportunityInputSchema = z.object({
  opportunityId: z.string().min(1).describe("ID de la oportunidad a eliminar."),
});

// ─── Skills ────────────────────────────────────────────────────────

export const listPipelines: Skill = {
  name: "list_pipelines",
  description: "Ver el mapa de ventas: Pipelines y sus stages (etapas). Vital para saber dónde mover un contacto.",
  inputSchema: listPipelinesInputSchema,
  requiredScopes: ["opportunities.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, _input, { ghl }) {
    try {
      const query = new URLSearchParams({ locationId: ctx.locationId });
      const data = await ghl.request("GET", `/opportunities/pipelines?${query.toString()}`);
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron listar los pipelines: ${message}` };
    }
  },
};

export const searchOpportunities: Skill = {
  name: "search_opportunities",
  description: "Buscar oportunidades en los pipelines. Se puede filtrar por pipeline, stage, status o texto libre.",
  inputSchema: searchOpportunitiesInputSchema,
  requiredScopes: ["opportunities.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof searchOpportunitiesInputSchema>;
    try {
      const data = await ghl.request("GET", "/opportunities/search", null, {
        location_id: ctx.locationId,
        pipeline_id: args.pipelineId,
        stage_id: args.stageId,
        status: args.status,
        q: args.query,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron buscar oportunidades: ${message}` };
    }
  },
};

export const createOpportunity: Skill = {
  name: "create_opportunity",
  description: "Crear una nueva oportunidad en un pipeline GHL.",
  inputSchema: createOpportunityInputSchema,
  requiredScopes: ["opportunities.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof createOpportunityInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a crear una oportunidad en \`${ctx.locationId}\`:`,
            ``,
            `  • Nombre: **${args.name}**`,
            `  • Pipeline: \`${args.pipelineId}\``,
            `  • Stage: \`${args.stageId}\``,
            `  • Contacto: \`${args.contactId}\``,
            ...(args.monetaryValue ? [`  • Valor: $${args.monetaryValue}`] : []),
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request("POST", "/opportunities/", {
        ...args,
        locationId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo crear la oportunidad: ${message}` };
    }
  },
};

export const updateOpportunity: Skill = {
  name: "update_opportunity",
  description: "Actualizar una oportunidad existente (mover de stage, cambiar status, etc.).",
  inputSchema: updateOpportunityInputSchema,
  requiredScopes: ["opportunities.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof updateOpportunityInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      const changes: string[] = [];
      if (args.stageId) changes.push(`Stage → \`${args.stageId}\``);
      if (args.status) changes.push(`Status → \`${args.status}\``);
      if (args.name) changes.push(`Nombre → **${args.name}**`);
      if (args.monetaryValue !== undefined) changes.push(`Valor → $${args.monetaryValue}`);

      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a actualizar la oportunidad \`${args.opportunityId}\`:`,
            ``,
            ...changes.map((c) => `  • ${c}`),
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    const { opportunityId, ...body } = args;
    try {
      const data = await ghl.request("PUT", `/opportunities/${opportunityId}`, body);
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo actualizar la oportunidad: ${message}` };
    }
  },
};

export const deleteOpportunity: Skill = {
  name: "delete_opportunity",
  description: "⚠️ ELIMINAR una oportunidad. Acción DESTRUCTIVA e irreversible.",
  inputSchema: deleteOpportunityInputSchema,
  requiredScopes: ["opportunities.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof deleteOpportunityInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `⚠️ **ACCIÓN DESTRUCTIVA** — Eliminar oportunidad`,
            ``,
            `  • ID: \`${args.opportunityId}\``,
            `  • Sub-cuenta: \`${ctx.locationId}\``,
            ``,
            `Esta acción es **irreversible**.`,
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      await ghl.request("DELETE", `/opportunities/${args.opportunityId}`);
      return { ok: true, data: { success: true } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo eliminar la oportunidad: ${message}` };
    }
  },
};

export const skills = [listPipelines, searchOpportunities, createOpportunity, updateOpportunity, deleteOpportunity];
