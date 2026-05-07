/**
 * Learning Loop — tipos del sistema de lecciones.
 *
 * Flujo: Caso cerrado → extractLesson() → LessonCandidate (pending)
 *        → humano aprueba → LessonApproved → indexado en LessonStore
 *        → searchLessons() inyecta contexto al runtime
 */

import { z } from "zod";

// ── Schemas zod ─────────────────────────────────────────────

export const lessonCandidateSchema = z.object({
  title: z.string().min(5, "Título muy corto"),
  problem: z.string().min(10, "Descripción del problema muy corta"),
  context: z.string().describe("Rubro, tipo de cuenta, condiciones previas"),
  stepsApplied: z.array(z.string()).min(1, "Al menos un paso"),
  skillsUsed: z.array(z.string()),
  outcome: z.string(),
  risks: z.string().default(""),
  tags: z.array(z.string()).default([]),
});

export type LessonCandidateExtracted = z.infer<typeof lessonCandidateSchema>;

// ── Interfaces de dominio ───────────────────────────────────

export type LessonVisibility = "private" | "cross-tenant";
export type LessonStatus = "pending" | "approved" | "rejected";

export interface LessonCandidate {
  id: string;
  conversationId: string;
  locationId: string;
  title: string;
  problem: string;
  context: string;
  stepsApplied: string[];
  skillsUsed: string[];
  outcome: string;
  risks: string;
  tags: string[];
  status: LessonStatus;
  visibility: LessonVisibility;
  version: number;
  supersededBy: string | null;
  createdAt: Date;
}

export interface LessonApproved extends LessonCandidate {
  status: "approved";
  approvedBy: string;
  approvedAt: Date;
  editedContent: string;
  embedding: number[] | null; // null en SQLite FTS5 mode
}

// ── Interfaz del store (abstrae FTS5 vs pgvector) ───────────

export interface LessonSearchResult {
  lesson: LessonApproved;
  score: number;
}

export interface LessonSearchContext {
  locationId: string;
  role: "internal" | "client";
  /** Internos ven cross-tenant + privadas de cualquier location.
   *  Clientes ven cross-tenant + privadas de su location. */
}

export interface LessonStore {
  /** Insertar candidata en la cola de pendientes. */
  insertCandidate(candidate: Omit<LessonCandidate, "id" | "createdAt">): Promise<LessonCandidate>;

  /** Obtener candidata por ID. */
  getCandidate(id: string): Promise<LessonCandidate | null>;

  /** Listar candidatas pendientes. */
  listPending(filters?: { locationId?: string; tag?: string }): Promise<LessonCandidate[]>;

  /** Aprobar candidata: moverla al store indexado. */
  approve(id: string, approvedBy: string, editedContent: string, visibility: LessonVisibility): Promise<LessonApproved>;

  /** Rechazar candidata. */
  reject(id: string): Promise<void>;

  /** Buscar lecciones aprobadas por relevancia textual/semántica. */
  search(query: string, ctx: LessonSearchContext, topK?: number): Promise<LessonSearchResult[]>;

  /** Obtener lección aprobada por ID. */
  getApproved(id: string): Promise<LessonApproved | null>;
}
