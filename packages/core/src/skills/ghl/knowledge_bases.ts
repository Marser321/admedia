/**
 * Skills GHL: Knowledge Bases — CRUD + gestión de documentos.
 *
 * Operaciones:
 *   - `list_knowledge_bases`    — lectura.
 *   - `create_knowledge_base`   — escritura, con confirmación.
 *   - `add_kb_document`         — escritura, con confirmación.
 *   - `delete_knowledge_base`   — destructiva, con confirmación + warning.
 *
 * GHL API Knowledge Bases (v2):
 *   - GET    /locations/{locationId}/knowledgeBases
 *   - POST   /locations/{locationId}/knowledgeBases
 *   - DELETE /locations/{locationId}/knowledgeBases/{id}
 *   - POST   /locations/{locationId}/knowledgeBases/{id}/documents
 *
 * NOTA: Si algún endpoint no está disponible, se documenta en ghl_api_gaps.md
 * y el test correspondiente queda skip con justificación.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listKnowledgeBasesInputSchema = z.object({}).describe(
  "Sin parámetros. Lista todas las knowledge bases de la sub-cuenta.",
);

export const createKnowledgeBaseInputSchema = z.object({
  name: z.string().min(1).max(200).describe("Nombre de la knowledge base."),
  description: z.string().optional().describe("Descripción opcional."),
});

export const addKbDocumentInputSchema = z.object({
  knowledgeBaseId: z.string().min(1).describe("ID de la knowledge base."),
  title: z.string().min(1).describe("Título del documento."),
  content: z.string().min(1).describe("Contenido del documento en markdown."),
  tags: z.array(z.string()).optional().describe("Tags para búsqueda."),
});

export const deleteKnowledgeBaseInputSchema = z.object({
  knowledgeBaseId: z.string().min(1).describe("ID de la knowledge base a eliminar."),
});

// ─── Skills ────────────────────────────────────────────────────────

export const listKnowledgeBases: Skill = {
  name: "list_knowledge_bases",
  description: "Listar todas las knowledge bases de la sub-cuenta GHL.",
  inputSchema: listKnowledgeBasesInputSchema,
  requiredScopes: ["locations.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request(
        "GET", `/locations/${ctx.locationId}/knowledgeBases`,
      );
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron listar las knowledge bases: ${message}` };
    }
  },
};

export const createKnowledgeBase: Skill = {
  name: "create_knowledge_base",
  description: "Crear una nueva knowledge base en la sub-cuenta GHL.",
  inputSchema: createKnowledgeBaseInputSchema,
  requiredScopes: ["locations.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof createKnowledgeBaseInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a crear una knowledge base en \`${ctx.locationId}\`:`,
            ``,
            `  • Nombre: **${args.name}**`,
            ...(args.description ? [`  • Descripción: ${args.description}`] : []),
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request(
        "POST", `/locations/${ctx.locationId}/knowledgeBases`,
        { name: args.name, description: args.description },
      );
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo crear la knowledge base: ${message}` };
    }
  },
};

export const addKbDocument: Skill = {
  name: "add_kb_document",
  description: "Agregar un documento a una knowledge base existente.",
  inputSchema: addKbDocumentInputSchema,
  requiredScopes: ["locations.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof addKbDocumentInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a agregar un documento a la KB \`${args.knowledgeBaseId}\`:`,
            ``,
            `  • Título: **${args.title}**`,
            `  • Contenido: ${args.content.length} caracteres`,
            ...(args.tags?.length ? [`  • Tags: ${args.tags.join(", ")}`] : []),
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request(
        "POST",
        `/locations/${ctx.locationId}/knowledgeBases/${args.knowledgeBaseId}/documents`,
        { title: args.title, content: args.content, tags: args.tags },
      );
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo agregar el documento: ${message}` };
    }
  },
};

export const deleteKnowledgeBase: Skill = {
  name: "delete_knowledge_base",
  description: "⚠️ ELIMINAR una knowledge base completa. Acción DESTRUCTIVA.",
  inputSchema: deleteKnowledgeBaseInputSchema,
  requiredScopes: ["locations.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof deleteKnowledgeBaseInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `⚠️ **ACCIÓN DESTRUCTIVA** — Eliminar knowledge base`,
            ``,
            `  • ID: \`${args.knowledgeBaseId}\``,
            `  • Sub-cuenta: \`${ctx.locationId}\``,
            ``,
            `Se eliminarán **todos los documentos** de esta KB.`,
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      await ghl.request(
        "DELETE",
        `/locations/${ctx.locationId}/knowledgeBases/${args.knowledgeBaseId}`,
      );
      return { ok: true, data: { success: true } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo eliminar la knowledge base: ${message}` };
    }
  },
};

export const skills = [listKnowledgeBases, createKnowledgeBase, addKbDocument, deleteKnowledgeBase];
