/**
 * Skills GHL: Calendars — lectura + creación de citas.
 *
 * Operaciones:
 *   - `list_calendars`       — lectura, sin confirmación.
 *   - `list_calendar_events` — lectura, sin confirmación.
 *   - `create_appointment`   — escritura, con confirmación.
 *
 * Migración 1:1 desde tools.ts: getCalendars, getCalendarEvents, createAppointment.
 */

import { z } from "zod";
import type { Skill, SkillResult } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listCalendarsInputSchema = z.object({}).describe(
  "Sin parámetros. Lista todos los calendarios de la sub-cuenta.",
);

export const listCalendarEventsInputSchema = z.object({
  calendarId: z.string().min(1).describe("ID del calendario."),
  startTime: z.union([z.string(), z.number()]).optional().describe(
    "Inicio del rango. Unix timestamp en ms o ISO 8601.",
  ),
  endTime: z.union([z.string(), z.number()]).optional().describe(
    "Fin del rango. Unix timestamp en ms o ISO 8601.",
  ),
});

export const createAppointmentInputSchema = z.object({
  calendarId: z.string().min(1).describe("ID del calendario donde agendar."),
  contactId: z.string().min(1).describe("ID del contacto a agendar."),
  startTime: z.string().min(1).describe("Inicio de la cita. ISO 8601 ej: 2026-03-25T10:00:00Z."),
  endTime: z.string().optional().describe("Fin de la cita. ISO 8601. Si se omite, GHL usa duración default."),
  title: z.string().optional().describe("Título de la cita."),
});

// ─── Skills ────────────────────────────────────────────────────────

export const listCalendars: Skill = {
  name: "list_calendars",
  description: "Listar todos los calendarios de la sub-cuenta GHL.",
  inputSchema: listCalendarsInputSchema,
  requiredScopes: ["calendars.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", "/calendars/", null, {
        locationId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron listar los calendarios: ${message}` };
    }
  },
};

export const listCalendarEvents: Skill = {
  name: "list_calendar_events",
  description: "Listar las citas/eventos de un calendario específico.",
  inputSchema: listCalendarEventsInputSchema,
  requiredScopes: ["calendars.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const data = await ghl.request("GET", "/calendars/events", null, {
        locationId: ctx.locationId,
        calendarId: (input as any).calendarId,
        startTime: (input as any).startTime,
        endTime: (input as any).endTime,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron listar los eventos: ${message}` };
    }
  },
};

export const createAppointment: Skill = {
  name: "create_appointment",
  description: "Agendar una cita en un calendario GHL. Requiere confirmación.",
  inputSchema: createAppointmentInputSchema,
  requiredScopes: ["calendars.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof createAppointmentInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a agendar una cita en la sub-cuenta \`${ctx.locationId}\`:`,
            ``,
            `  • Calendario: \`${args.calendarId}\``,
            `  • Contacto: \`${args.contactId}\``,
            `  • Inicio: ${args.startTime}`,
            ...(args.title ? [`  • Título: **${args.title}**`] : []),
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request("POST", "/calendars/events/appointments", {
        calendarId: args.calendarId,
        locationId: ctx.locationId,
        contactId: args.contactId,
        startTime: args.startTime,
        endTime: args.endTime,
        title: args.title,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo crear la cita: ${message}` };
    }
  },
};

export const skills = [listCalendars, listCalendarEvents, createAppointment];
