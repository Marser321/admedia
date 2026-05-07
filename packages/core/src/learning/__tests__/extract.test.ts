import { describe, it, expect } from "vitest";
import { extractLesson } from "../extract.js";

describe("extractLesson", () => {
  it("should extract a valid lesson from conversation history", async () => {
    const mockHistory = [
      { role: "user", content: "Necesito configurar un calendario de citas para mi estudio migratorio" },
      { role: "assistant", content: "Voy a crear el calendario. He usado list_calendars y create_appointment." },
      { role: "user", content: "Perfecto, funciona. Gracias!" },
    ];

    const result = await extractLesson({
      conversationHistory: mockHistory,
      generateFn: async () => JSON.stringify({
        title: "Configurar calendario para estudio migratorio",
        problem: "Cliente necesitaba un calendario de citas para su estudio",
        context: "Rubro migratorio, cuenta nueva sin calendarios previos",
        stepsApplied: ["Listar calendarios existentes", "Crear nuevo calendario de citas"],
        skillsUsed: ["list_calendars", "create_appointment"],
        outcome: "Calendario creado y funcional",
        risks: "Revisar zona horaria del location",
        tags: ["migratorio", "calendarios"],
      }),
    });

    expect(result.ok).toBe(true);
    expect(result.skip).toBeUndefined();
    expect(result.lesson).toBeDefined();
    expect(result.lesson!.title).toBe("Configurar calendario para estudio migratorio");
    expect(result.lesson!.stepsApplied).toHaveLength(2);
    expect(result.lesson!.skillsUsed).toContain("list_calendars");
    expect(result.lesson!.tags).toContain("migratorio");
  });

  it("should return skip=true for trivial conversations", async () => {
    const result = await extractLesson({
      conversationHistory: [
        { role: "user", content: "Hola" },
        { role: "assistant", content: "Hola! ¿En qué puedo ayudarte?" },
      ],
      generateFn: async () => JSON.stringify({
        title: "SKIP",
        problem: "Conversación trivial sin lecciones extraíbles",
        context: "",
        stepsApplied: [],
        skillsUsed: [],
        outcome: "",
        risks: "",
        tags: [],
      }),
    });

    expect(result.ok).toBe(true);
    expect(result.skip).toBe(true);
  });

  it("should handle invalid JSON gracefully with fallback", async () => {
    const result = await extractLesson({
      conversationHistory: [
        { role: "user", content: "Configurar pipeline" },
        { role: "assistant", content: "Pipeline configurado." },
      ],
      generateFn: async () => "This is not JSON at all, just text about pipeline configuration",
    });

    expect(result.ok).toBe(true);
    expect(result.lesson).toBeDefined();
    expect(result.lesson!.title).toBe("Lección extraída (formato libre)");
    expect(result.lesson!.problem).toContain("pipeline");
  });

  it("should handle generation errors", async () => {
    const result = await extractLesson({
      conversationHistory: [{ role: "user", content: "test" }],
      generateFn: async () => { throw new Error("API Error"); },
    });

    expect(result.ok).toBe(false);
    expect(result.error).toBe("API Error");
  });
});
