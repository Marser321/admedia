import { describe, it, expect, beforeEach } from "vitest";
import { AgentRegistry, createAgentRegistry } from "../registry.js";

describe("AgentRegistry", () => {
  let registry: AgentRegistry;

  beforeEach(() => {
    registry = createAgentRegistry();
  });

  it("debe registrar los 3 agentes por defecto al instanciarse", () => {
    const agents = registry.list();
    expect(agents.length).toBeGreaterThanOrEqual(3);
    expect(registry.getAgent("ventas")).toBeDefined();
    expect(registry.getAgent("soporte")).toBeDefined();
    expect(registry.getAgent("estrategia")).toBeDefined();
  });

  it("debe permitir registrar un nuevo agente", () => {
    registry.register({
      id: "marketing",
      role: "Agente de Marketing",
      systemPrompt: "Eres un agente de marketing.",
      allowedSkills: []
    });

    const agent = registry.getAgent("marketing");
    expect(agent).toBeDefined();
    expect(agent?.role).toBe("Agente de Marketing");
  });

  it("debe lanzar un error si se intenta registrar un agente con ID duplicado", () => {
    expect(() => {
      registry.register({
        id: "ventas",
        role: "Duplicado",
        systemPrompt: "Test",
        allowedSkills: []
      });
    }).toThrow(/ya registrado/);
  });

  it("debe retornar undefined para un ID inexistente", () => {
    const agent = registry.getAgent("no-existe");
    expect(agent).toBeUndefined();
  });
});
