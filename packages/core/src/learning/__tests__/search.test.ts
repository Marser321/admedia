import { describe, it, expect, beforeEach } from "vitest";
import { searchLessons, formatLessonsAsContext } from "../search.js";
import type { LessonStore, LessonSearchResult, LessonApproved, LessonSearchContext } from "../types.js";
import type { SessionContext } from "../../skills/types.js";

function makeMockStore(lessons: LessonApproved[]): LessonStore {
  return {
    async insertCandidate() { throw new Error("not impl"); },
    async getCandidate() { return null; },
    async listPending() { return []; },
    async approve() { throw new Error("not impl"); },
    async reject() {},
    async getApproved() { return null; },
    async search(query: string, ctx: LessonSearchContext, topK = 3): Promise<LessonSearchResult[]> {
      // Simple mock: filter by query word match in title
      return lessons
        .filter((l) => {
          // Tenant filter
          if (ctx.role === "client" && l.visibility === "private" && l.locationId !== ctx.locationId) {
            return false;
          }
          return l.title.toLowerCase().includes(query.toLowerCase()) ||
                 l.problem.toLowerCase().includes(query.toLowerCase());
        })
        .slice(0, topK)
        .map((l, i) => ({ lesson: l, score: 1 - i * 0.1 }));
    },
  };
}

const baseLessonApproved: LessonApproved = {
  id: "lesson-1",
  conversationId: "conv-1",
  locationId: "loc-A",
  title: "Configurar calendario migratorio",
  problem: "Cliente necesitaba calendario para citas de visa",
  context: "Rubro migratorio",
  stepsApplied: ["Listar calendarios", "Crear cita"],
  skillsUsed: ["list_calendars", "create_appointment"],
  outcome: "Calendario funcional",
  risks: "Zona horaria",
  tags: ["migratorio", "calendarios"],
  status: "approved",
  visibility: "cross-tenant",
  version: 1,
  supersededBy: null,
  createdAt: new Date(),
  approvedBy: "admin-1",
  approvedAt: new Date(),
  editedContent: "Cómo configurar un calendario de citas para estudio migratorio.",
  embedding: null,
};

const privateLessonLocB: LessonApproved = {
  ...baseLessonApproved,
  id: "lesson-private-B",
  locationId: "loc-B",
  title: "Pipeline secreto de loc-B",
  problem: "Configuración privada de pipelines",
  visibility: "private",
  tags: ["pipelines"],
};

describe("searchLessons", () => {
  const store = makeMockStore([baseLessonApproved, privateLessonLocB]);

  it("should return relevant lessons for a query", async () => {
    const ctx: SessionContext = { userId: "u1", role: "internal", locationId: "loc-A" };
    const results = await searchLessons(store, "calendario", ctx);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].lesson.title).toContain("calendario");
  });

  it("should return empty for empty query", async () => {
    const ctx: SessionContext = { userId: "u1", role: "internal", locationId: "loc-A" };
    const results = await searchLessons(store, "", ctx);
    expect(results).toHaveLength(0);
  });

  it("internal should see private lessons from any location", async () => {
    const ctx: SessionContext = { userId: "u1", role: "internal", locationId: "loc-A" };
    const results = await searchLessons(store, "Pipeline secreto", ctx);
    expect(results.length).toBeGreaterThan(0);
  });

  it("client should NOT see private lessons from another location", async () => {
    const ctx: SessionContext = { userId: "u2", role: "client", locationId: "loc-A" };
    const results = await searchLessons(store, "Pipeline secreto", ctx);
    expect(results).toHaveLength(0);
  });

  it("client SHOULD see cross-tenant lessons", async () => {
    const ctx: SessionContext = { userId: "u2", role: "client", locationId: "loc-C" };
    const results = await searchLessons(store, "calendario", ctx);
    expect(results.length).toBeGreaterThan(0);
  });
});

describe("formatLessonsAsContext", () => {
  it("should return empty string for no results", () => {
    expect(formatLessonsAsContext([])).toBe("");
  });

  it("should format lessons as readable context", () => {
    const results: LessonSearchResult[] = [
      { lesson: baseLessonApproved, score: 0.9 },
    ];
    const ctx = formatLessonsAsContext(results);
    expect(ctx).toContain("LECCIONES APRENDIDAS");
    expect(ctx).toContain("Configurar calendario migratorio");
    expect(ctx).toContain("calendario para citas de visa");
  });
});
