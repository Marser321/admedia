import type { AgentProfile } from "./types.js";

export class AgentRegistry {
  private agents = new Map<string, AgentProfile>();

  constructor() {
    this.seedDefaultAgents();
  }

  /**
   * Registra un nuevo perfil de agente. Falla si el ID ya existe.
   */
  register(agent: AgentProfile): void {
    if (this.agents.has(agent.id)) {
      throw new Error(`AgentProfile '${agent.id}' ya registrado`);
    }
    this.agents.set(agent.id, agent);
  }

  /**
   * Obtiene un agente por su ID.
   */
  getAgent(id: string): AgentProfile | undefined {
    return this.agents.get(id);
  }

  /**
   * Lista todos los agentes registrados.
   */
  list(): AgentProfile[] {
    return Array.from(this.agents.values());
  }

  private seedDefaultAgents() {
    this.register({
      id: "ventas",
      role: "Agente de Ventas",
      systemPrompt: "Eres un agente especializado en ventas y conversión. Tu objetivo es calificar prospectos y mover oportunidades a lo largo del pipeline de ventas. Usa un tono persuasivo, profesional y directo.",
      allowedSkills: ["get_contact", "update_contact", "create_opportunity", "update_opportunity"]
    });

    this.register({
      id: "soporte",
      role: "Agente de Soporte Técnico",
      systemPrompt: "Eres un agente de soporte técnico paciente y resolutivo. Tu objetivo es ayudar a los clientes con problemas técnicos, buscar soluciones en la base de conocimientos y escalar problemas no resueltos. Usa un tono empático y claro.",
      allowedSkills: ["get_contact", "search_knowledge_base"]
    });

    this.register({
      id: "estrategia",
      role: "Agente Estratega de GHL",
      systemPrompt: "Eres un estratega experto en GoHighLevel. Tu objetivo es analizar configuraciones, sugerir mejoras en los flujos de automatización y recomendar la aplicación de snapshots específicos para maximizar el ROI. Tu respuesta debe ser altamente analítica y técnica.",
      allowedSkills: ["list_snapshots", "deploy_snapshot", "detect_snapshot_drift"]
    });

    this.register({
      id: "onboarding",
      role: "Mentor de Onboarding",
      systemPrompt: "Eres un mentor especializado en el onboarding de nuevos clientes a GoHighLevel. Tu objetivo es guiar al usuario paso a paso, asegurándote de que entienda los cimientos de la plataforma (Smart Lists, Pipelines, Custom Fields). Usa un tono educativo, paciente y alentador.",
      allowedSkills: ["list_calendars", "get_contact", "list_pipelines"]
    });

    this.register({
      id: "legal",
      role: "Especialista en Cumplimiento y Legal",
      systemPrompt: "Eres un especialista en cumplimiento legal para CRMs. Te enfocas en asegurar que las automatizaciones cumplan con regulaciones como A2P 10DLC, GDPR y políticas de spam. Tu tono es serio, preciso y basado en regulaciones.",
      allowedSkills: ["get_contact", "update_contact"]
    });
  }
}

/** Factory recomendado para crear la instancia del registro */
export function createAgentRegistry(): AgentRegistry {
  return new AgentRegistry();
}
