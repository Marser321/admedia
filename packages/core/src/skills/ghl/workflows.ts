/**
 * Skills GHL: Workflows — lectura + asignar/remover contactos.
 *
 * Operaciones:
 *   - `list_workflows`              — lectura.
 *   - `add_contact_to_workflow`     — escritura peligrosa, confirmación + warning.
 *   - `remove_contact_from_workflow`— escritura, con confirmación.
 *
 * Migración 1:1 desde tools.ts.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

export const listWorkflowsInputSchema = z.object({}).describe(
  "Sin parámetros. Lista todos los workflows/automatizaciones activos.",
);

export const addContactToWorkflowInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto."),
  workflowId: z.string().min(1).describe("ID del workflow."),
});

export const removeContactFromWorkflowInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto."),
  workflowId: z.string().min(1).describe("ID del workflow."),
});

export const listWorkflows: Skill = {
  name: "list_workflows",
  description: "Listar todos los workflows o automatizaciones activos en GHL.",
  inputSchema: listWorkflowsInputSchema,
  requiredScopes: ["workflows.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", "/workflows/", null, {
        locationId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron listar los workflows: ${message}` };
    }
  },
};

export const addContactToWorkflow: Skill = {
  name: "add_contact_to_workflow",
  description: "⚠️ METER a un contacto en un workflow/campaña. PELIGROSO — puede disparar SMS/Email. Confirmación obligatoria.",
  inputSchema: addContactToWorkflowInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof addContactToWorkflowInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `⚠️ **ACCIÓN PELIGROSA** — Agregar contacto a workflow`,
            ``,
            `  • Contacto: \`${args.contactId}\``,
            `  • Workflow: \`${args.workflowId}\``,
            ``,
            `Esto puede disparar SMS, emails u otras automatizaciones.`,
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request("POST", `/contacts/${args.contactId}/workflow/${args.workflowId}`);
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo agregar al workflow: ${message}` };
    }
  },
};

export const removeContactFromWorkflow: Skill = {
  name: "remove_contact_from_workflow",
  description: "Sacar a un contacto de un workflow/campaña. Requiere confirmación.",
  inputSchema: removeContactFromWorkflowInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof removeContactFromWorkflowInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a sacar al contacto \`${args.contactId}\` del workflow \`${args.workflowId}\`.`,
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request("DELETE", `/contacts/${args.contactId}/workflow/${args.workflowId}`);
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo remover del workflow: ${message}` };
    }
  },
};

export const skills = [listWorkflows, addContactToWorkflow, removeContactFromWorkflow];
