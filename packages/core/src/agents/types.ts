export interface AgentProfile {
  /** Identificador único del agente (ej: "ventas", "soporte") */
  id: string;
  /** El rol o nombre legible del agente (ej: "Agente de Ventas") */
  role: string;
  /** El prompt de sistema que define la personalidad y reglas del agente */
  systemPrompt: string;
  /** Lista de nombres de skills que este agente tiene permitido usar */
  allowedSkills: string[];
}
