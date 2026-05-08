import { z } from "zod";
import type { Skill } from "../types.js";

// ─────────────────────────────────────────────────────────────────────
// 1. Schemas zod
// ─────────────────────────────────────────────────────────────────────

export const getCoursesInputSchema = z.object({});
export type GetCoursesInput = z.infer<typeof getCoursesInputSchema>;

// ─────────────────────────────────────────────────────────────────────
// 2. Skill
// ─────────────────────────────────────────────────────────────────────

export const getCourses: Skill<GetCoursesInput, any> = {
  name: "get_courses",
  description: "Lista todos los cursos y membresías disponibles en la sub-cuenta.",
  inputSchema: getCoursesInputSchema,
  requiredScopes: ["courses.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,
  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", "/courses/courses/", null, {
        locationId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Error al obtener cursos: ${message}` };
    }
  },
};

export const skills = [getCourses];
