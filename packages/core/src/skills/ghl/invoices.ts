/**
 * Skills GHL: Facturas (Invoices).
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listInvoicesInputSchema = z.object({
  contactId: z.string().optional().describe("Filtrar por ID del contacto."),
  status: z.enum(["draft", "sent", "paid", "void", "overdue", "partially_paid"]).optional(),
  limit: z.number().int().min(1).max(100).optional().default(20),
  offset: z.string().optional().describe("Cursor de paginación."),
});

export const createInvoiceInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto al que se le facturará."),
  title: z.string().min(1).describe("Título o nombre de la factura."),
  items: z.array(z.object({
    name: z.string(),
    price: z.number().positive(),
    qty: z.number().positive().int(),
  })).min(1).describe("Líneas de la factura."),
});

export const getSubscriptionsInputSchema = z.object({});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlInvoice {
  id: string;
  title: string;
  status: string;
  total: number;
  currency: string;
  issueDate: string;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listInvoices: Skill<z.infer<typeof listInvoicesInputSchema>, { invoices: GhlInvoice[] }> = {
  name: "list_invoices",
  description: "Listar facturas de la sub-cuenta.",
  inputSchema: listInvoicesInputSchema,
  requiredScopes: ["invoices.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const query: any = { altId: ctx.locationId, altType: "location", contactId: input.contactId, status: input.status, limit: input.limit };
      if (input.offset) query.offset = input.offset;

      const result = await ghl.request<{ invoices: GhlInvoice[] }>(
        "GET",
        `/invoices/`,
        null,
        query
      );
      return { ok: true, data: { invoices: result.invoices || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const createInvoice: Skill<z.infer<typeof createInvoiceInputSchema>, { invoice: GhlInvoice }> = {
  name: "create_invoice",
  description: "Crear una nueva factura (invoice) para un contacto.",
  inputSchema: createInvoiceInputSchema,
  requiredScopes: ["invoices.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      const total = input.items.reduce((acc, item) => acc + item.price * item.qty, 0);
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a crear la factura "${input.title}" para el contacto ${input.contactId} por un total de $${total}. ¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      const result = await ghl.request<{ invoice: GhlInvoice }>(
        "POST",
        `/invoices/`,
        { ...input, altId: ctx.locationId, altType: "location" }
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const getInvoices: Skill<z.infer<typeof listInvoicesInputSchema>, { invoices: GhlInvoice[] }> = {
  ...listInvoices,
  name: "get_invoices",
  description: "[Legacy Name] Listar facturas de la sub-cuenta.",
};

export const skills = [listInvoices, createInvoice, getInvoices];
