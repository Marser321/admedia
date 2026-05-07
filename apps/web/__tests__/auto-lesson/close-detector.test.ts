import { describe, it, expect } from "vitest";
import { detectClose } from "../../src/lib/auto-lesson/close-detector";

describe("detectClose Heuristic", () => {
  const now = new Date("2026-05-05T12:00:00Z");

  it("should close after 24h of inactivity", () => {
    const lastMessageAt = new Date("2026-05-04T11:00:00Z"); // 25h ago
    const result = detectClose({
      lastMessageAt,
      messages: [{ role: "user", content: "hola", createdAt: lastMessageAt }],
      now,
    });
    expect(result.shouldClose).toBe(true);
    expect(result.reason).toBe("inactivity");
  });

  it("should close after 1h if the last message is 'gracias'", () => {
    const lastMessageAt = new Date("2026-05-05T10:30:00Z"); // 1.5h ago
    const result = detectClose({
      lastMessageAt,
      messages: [
        { role: "assistant", content: "De nada", createdAt: new Date("2026-05-05T10:29:00Z") },
        { role: "user", content: "gracias!", createdAt: lastMessageAt }
      ],
      now,
    });
    expect(result.shouldClose).toBe(true);
    expect(result.reason).toBe("semantic");
    expect(result.confidence).toBeGreaterThanOrEqual(0.8);
  });

  it("should NOT close if only 30m passed and last message is generic", () => {
    const lastMessageAt = new Date("2026-05-05T11:30:00Z"); // 30m ago
    const result = detectClose({
      lastMessageAt,
      messages: [{ role: "user", content: "necesito ayuda", createdAt: lastMessageAt }],
      now,
    });
    expect(result.shouldClose).toBe(false);
  });

  it("should close with high confidence for short thank you messages", () => {
    const lastMessageAt = new Date("2026-05-05T10:00:00Z"); // 2h ago
    const result = detectClose({
      lastMessageAt,
      messages: [{ role: "user", content: "listo", createdAt: lastMessageAt }],
      now,
    });
    expect(result.shouldClose).toBe(true);
    expect(result.confidence).toBeGreaterThan(0.9);
  });

  it("should increase confidence if tool calls were detected recently", () => {
    const lastMessageAt = new Date("2026-05-05T10:30:00Z"); // 1.5h ago
    const result = detectClose({
      lastMessageAt,
      messages: [
        { role: "assistant", content: "Buscando...", createdAt: new Date("2026-05-05T10:28:00Z"), toolCalls: '[{"name": "search"}]' },
        { role: "user", content: "gracias!", createdAt: lastMessageAt }
      ],
      now,
    });
    expect(result.shouldClose).toBe(true);
    expect(result.confidence).toBeGreaterThan(0.85); // 0.8 base + 0.1 bonus
    expect(result.evidence).toContain("Tool calls detectadas en el contexto de cierre.");
  });
});
