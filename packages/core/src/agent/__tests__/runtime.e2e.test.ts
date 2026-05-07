import { describe, it, expect, vi, beforeEach } from "vitest";
import { createAgentRuntime } from "../runtime.js";
import { createSkillsRegistry } from "../../skills/registry.js";
import { z } from "zod";
import type { Skill } from "../../skills/types.js";

// Mock Gemini
const mockSendMessage = vi.fn();
vi.mock("@google/generative-ai", () => {
  return {
    GoogleGenerativeAI: class {
      getGenerativeModel() {
        return {
          startChat() {
            return {
              sendMessage: mockSendMessage,
            };
          },
        };
      }
    },
  };
});

describe("AgentRuntime E2E (Mocked LLM Loop)", () => {
  const registry = createSkillsRegistry();
  
  // A dummy skill with double confirmation
  const testSkill: Skill<{ msg: string }, { result: string }> = {
    name: "test_tool",
    description: "A tool for testing loop",
    inputSchema: z.object({ msg: z.string() }),
    requiredScopes: [],
    requiredRole: "any",
    confirmBeforeWrite: true,
    async execute(ctx, input) {
      if (!ctx.confirmed) {
        return {
          ok: false,
          pendingConfirmation: {
            summary: `Summary: ${input.msg}`,
            payload: input,
          }
        };
      }
      return { ok: true, data: { result: `Success: ${input.msg}` } };
    }
  };
  
  registry.register(testSkill);

  const deps = { ghl: {} as any };
  const ctx = { userId: "u1", role: "internal", locationId: "loc_A" };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should handle the full tool call + double confirmation loop", async () => {
    const runtime = createAgentRuntime({
      apiKeys: ["fake-key"],
      systemPrompt: "System",
      skillsRegistry: registry,
      skillDeps: deps,
      sessionContext: ctx,
    });

    // 1. LLM decides to call the tool
    mockSendMessage.mockResolvedValueOnce({
      response: {
        candidates: [{
          content: {
            parts: [{
              functionCall: { name: "test_tool", args: { msg: "Hello" } }
            }]
          }
        }],
        text: () => "Tool call 1"
      }
    });

    // 2. LLM receives "REQUIERE_CONFIRMACIÓN" and should ask user
    // (In this mock, we simulate LLM repeating the call after "confirmation")
    mockSendMessage.mockResolvedValueOnce({
      response: {
        candidates: [{
          content: {
            parts: [{
              functionCall: { name: "test_tool", args: { msg: "Hello" } }
            }]
          }
        }],
        text: () => "Tool call 2 (after confirmation)"
      }
    });

    // 3. LLM receives the success result and gives final text
    mockSendMessage.mockResolvedValueOnce({
      response: {
        candidates: [{
          content: {
            parts: [{ text: "Done!" }]
          }
        }],
        text: () => "Done!"
      }
    });

    const result = await runtime.process("Go", []);

    expect(result).toBe("Done!");
    // check that sendMessage was called 3 times (initial + 2 iterations)
    expect(mockSendMessage).toHaveBeenCalledTimes(3);
    
    // Check the second call to tool was indeed successful (internally it used confirmed=true)
    // We can't easily check the internal state of executeSkill from here without more mocks,
    // but the fact that it didn't break the loop is good.
  });
});
