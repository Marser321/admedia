/**
 * Skills GHL: Tareas de contactos.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listContactTasksInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto."),
});

export const createTaskInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto asociado a la tarea."),
  title: z.string().min(1).describe("Título de la tarea."),
  body: z.string().optional().describe("Descripción de la tarea."),
  dueDate: z.string().optional().describe("Fecha límite (ISO 8601)."),
  completed: z.boolean().optional().default(false),
});

export const updateTaskInputSchema = createTaskInputSchema.extend({
  taskId: z.string().min(1).describe("ID de la tarea a actualizar."),
});

export const deleteTaskInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto."),
  taskId: z.string().min(1).describe("ID de la tarea a eliminar."),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlTask {
  id: string;
  contactId: string;
  title: string;
  body?: string;
  dueDate?: string;
  completed: boolean;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listContactTasks: Skill<z.infer<typeof listContactTasksInputSchema>, { tasks: GhlTask[] }> = {
  name: "list_contact_tasks",
  description: "Listar todas las tareas de un contacto específico.",
  inputSchema: listContactTasksInputSchema,
  requiredScopes: ["contacts.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ tasks: GhlTask[] }>(
        "GET",
        `/contacts/${input.contactId}/tasks`
      );
      return { ok: true, data: { tasks: result.tasks || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const createTask: Skill<z.infer<typeof createTaskInputSchema>, { task: GhlTask }> = {
  name: "create_task",
  description: "Crear una nueva tarea para un contacto.",
  inputSchema: createTaskInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: false, // Menor riesgo, no requiere doble confirmación estricta a menos que sea política general. Lo mantenemos en false por agilidad, como el legacy.

  async execute(ctx, input, { ghl }) {
    try {
      const { contactId, ...body } = input;
      const result = await ghl.request<{ task: GhlTask }>(
        "POST",
        `/contacts/${contactId}/tasks`,
        body
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const updateTask: Skill<z.infer<typeof updateTaskInputSchema>, { task: GhlTask }> = {
  name: "update_task",
  description: "Actualizar una tarea existente (ej. marcar como completada).",
  inputSchema: updateTaskInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    const { contactId, taskId, ...body } = input;
    try {
      const result = await ghl.request<{ task: GhlTask }>(
        "PUT",
        `/contacts/${contactId}/tasks/${taskId}`,
        body
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const deleteTask: Skill<z.infer<typeof deleteTaskInputSchema>, { success: boolean }> = {
  name: "delete_task",
  description: "Eliminar una tarea de un contacto.",
  inputSchema: deleteTaskInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a eliminar la tarea ${input.taskId} del contacto ${input.contactId}. ¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      await ghl.request(
        "DELETE",
        `/contacts/${input.contactId}/tasks/${input.taskId}`
      );
      return { ok: true, data: { success: true } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const skills = [listContactTasks, createTask, updateTask, deleteTask];
