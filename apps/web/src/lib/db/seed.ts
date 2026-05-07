/**
 * Seed script for development database
 * Run: npx tsx src/lib/db/seed.ts
 */
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

const sqlite = new Database("sqlite.db");
const db = drizzle(sqlite, { schema });

async function seed() {
  console.log("🌱 Seeding database...");

  // Seed lessons
  const lessonsData = [
    {
      title: "Automatización de SMS en Gimnasios",
      problem: "Los dueños de gimnasios reciben SMS automatizados que parecen robóticos y no generan respuestas.",
      context: "Onboarding de cliente Iron Fitness Gym con pipeline de retención de miembros.",
      stepsApplied: JSON.stringify([
        "Configurar un delay de 5 minutos en el workflow de primer contacto",
        "Personalizar el template con el nombre del gym y el plan contratado",
        "Agregar variantes A/B en el copy del SMS"
      ]),
      skillsUsed: JSON.stringify(["ghl_mentor", "workflow_builder"]),
      outcome: "La tasa de respuesta subió de 8% a 20% con el delay de 5 minutos.",
      risks: JSON.stringify(["Si el delay es mayor a 10 min, el lead puede haber perdido interés"]),
      tags: JSON.stringify(["gimnasios", "sms", "workflows", "retention"]),
      visibility: "cross-tenant" as const,
      confidence: 85,
      status: "pending" as const,
      locationId: "loc_gym_01",
    },
    {
      title: "Filtros de Oportunidad para Inversores Inmobiliarios",
      problem: "Los inversores inmobiliarios son tratados como leads normales y pasan por el funnel completo de nutrición.",
      context: "Pipeline Inmobiliario de Luxury Real Estate Miami, etapa de calificación.",
      stepsApplied: JSON.stringify([
        "Crear un tag 'inversor' con trigger automático basado en custom field 'Presupuesto > $500K'",
        "Configurar un workflow que mueva oportunidades con tag 'inversor' directamente a 'Cierre Caliente'",
        "Notificar al equipo de ventas VIP por email interno"
      ]),
      skillsUsed: JSON.stringify(["ghl_mentor", "pipeline_optimizer"]),
      outcome: "Ciclo de venta reducido en 3 días para inversores. Tasa de cierre +15%.",
      risks: JSON.stringify(["Si el threshold de presupuesto es muy bajo, leads no calificados llegan a cierre"]),
      tags: JSON.stringify(["inmobiliaria", "pipelines", "inversores", "vip"]),
      visibility: "cross-tenant" as const,
      confidence: 92,
      status: "pending" as const,
      locationId: "loc_re_02",
    },
    {
      title: "Zona Horaria Forzada en Calendarios GHL",
      problem: "Las citas presenciales se agendan con la zona horaria del visitante web en lugar de la del local.",
      context: "Configuración de calendarios para Tramites USA Express, oficina en Miami.",
      stepsApplied: JSON.stringify([
        "En Calendar Settings → forzar timezone del negocio (America/New_York)",
        "Agregar nota aclaratoria en el form de booking: 'Horarios en hora de Miami (EST)'",
        "Verificar que los recordatorios por SMS muestren la hora correcta"
      ]),
      skillsUsed: JSON.stringify(["ghl_mentor"]),
      outcome: "Eliminación total de errores de zona horaria en citas presenciales.",
      risks: JSON.stringify([]),
      tags: JSON.stringify(["calendarios", "timezone", "citas", "configuración"]),
      visibility: "cross-tenant" as const,
      confidence: 98,
      status: "approved" as const,
      locationId: "loc_mig_03",
    },
    {
      title: "Automatización de Seguimiento para Crédito",
      problem: "Los clientes de reparación de crédito abandonan el proceso a los 30 días por falta de comunicación.",
      context: "Credit Repair Pros necesita un workflow de retención a 90 días.",
      stepsApplied: JSON.stringify([
        "Crear una secuencia de emails de 90 días con hitos cada 15 días",
        "Incluir un scorecard visual del progreso crediticio en cada email",
        "Trigger de alerta al equipo si el cliente no abre 2 emails consecutivos"
      ]),
      skillsUsed: JSON.stringify(["ghl_mentor", "workflow_builder", "email_designer"]),
      outcome: "Retención a 90 días subió de 45% a 72%.",
      risks: JSON.stringify(["El scorecard requiere integración con el proveedor de crédito"]),
      tags: JSON.stringify(["crédito", "retención", "email", "nurturing"]),
      visibility: "cross-tenant" as const,
      confidence: 78,
      status: "pending" as const,
      locationId: "loc_cred_04",
    }
  ];

  for (const lesson of lessonsData) {
    await db.insert(schema.lessons).values(lesson);
  }

  console.log(`✅ Inserted ${lessonsData.length} lessons`);

  // Seed action logs
  const logsData = [
    {
      locationId: "loc_gym_01",
      type: "SYSTEM" as const,
      status: "success" as const,
      endpoint: "Agent Runtime initialized",
    },
    {
      locationId: "loc_gym_01",
      type: "API_CALL" as const,
      status: "success" as const,
      method: "GET",
      endpoint: "/ghl/pipelines",
      duration: 120,
    },
    {
      locationId: "loc_gym_01",
      type: "TOOL_EXEC" as const,
      status: "success" as const,
      endpoint: "get_pipelines",
      params: JSON.stringify({ locationId: "loc_gym_01" }),
      duration: 85,
    },
    {
      locationId: "loc_gym_01",
      type: "LLM_THOUGHT" as const,
      status: "success" as const,
      endpoint: "Analyzing pipeline stages for retention optimization",
    },
  ];

  for (const log of logsData) {
    await db.insert(schema.actionLogs).values(log);
  }

  console.log(`✅ Inserted ${logsData.length} action logs`);
  console.log("🎉 Seed complete!");
  
  sqlite.close();
}

seed().catch(console.error);
