import { db } from "./src/lib/db/index";
import { lessons } from "./src/lib/db/schema";

async function seed() {
  console.log("🌱 Enriqueciendo base de conocimientos para MMSME...");
  
  const mmsmeLesson = {
    title: "Estructura Base de Cuenta MMSME",
    problem: "Necesidad de conocer la configuración técnica inicial para operar con seguridad.",
    context: "Configuración detectada el 2026-05-05 para la location jVN1Fj8v5EwqM4THt1ND.",
    stepsApplied: JSON.stringify([
      "Mapeo de Pipelines: Marketing Pipeline (6 etapas)",
      "Mapeo de Custom Fields: 6 campos de perfilamiento (interés, urgencia, presupuesto)",
      "Mapeo de Workflows: Router Principal - IA Multicanal"
    ]),
    skillsUsed: JSON.stringify(["list_pipelines", "get_custom_fields", "get_workflows"]),
    outcome: "La cuenta está lista para automatización multicanal. El Router Principal orquesta la lógica basada en los campos de perfilamiento.",
    risks: JSON.stringify(["Evitar duplicar contactos si el Router no tiene validación de email"]),
    tags: JSON.stringify(["mmsme", "setup", "mapping"]),
    visibility: "private" as const,
    status: "approved" as const,
    locationId: "jVN1Fj8v5EwqM4THt1ND",
    confidence: 100
  };

  try {
    await db.insert(lessons).values(mmsmeLesson);
    console.log("✅ Lección de MMSME guardada y aprobada.");
  } catch (err) {
    console.error("❌ Error al guardar lección:", err);
  }
}

seed();
