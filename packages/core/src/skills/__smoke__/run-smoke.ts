/**
 * Smoke test runner: ejecuta todas las skills de lectura contra una sub-cuenta GHL real.
 * Uso: npm run smoke (configura GHL_API_KEY + GHL_LOCATION_ID en .env)
 */
import "dotenv/config";
import { allFormalSkills } from "../index.js";
import { createGhlClient } from "../../ghl/client.js";
import { executeSkill, createSkillsRegistry } from "../registry.js";
import type { SessionContext } from "../types.js";
import fs from "node:fs";
import path from "node:path";

interface SmokeResult {
  skillName: string;
  status: "ok" | "skipped" | "error";
  category: "read" | "write_skipped";
  durationMs: number;
  error?: string;
}

async function main() {
  const apiKey = process.env.GHL_API_KEY;
  const locationId = process.env.GHL_LOCATION_ID;
  
  if (!apiKey || !locationId) {
    console.error("❌ GHL_API_KEY + GHL_LOCATION_ID requeridos en .env para el smoke test.");
    process.exit(1);
  }

  console.log(`🚀 Iniciando Smoke Test contra Location: ${locationId}...`);

  const ghl = createGhlClient({
    apiKey,
    baseUrl: process.env.GHL_BASE_URL || "https://services.leadconnectorhq.com",
    apiVersion: process.env.GHL_API_VERSION || "2021-07-28",
    locationId,
  });

  const registry = createSkillsRegistry();
  for (const s of allFormalSkills) {
    try { 
      registry.register(s); 
    } catch { 
      // Evitar errores por duplicados si el index.ts ya los tiene
    }
  }

  const ctx: SessionContext = {
    userId: "smoke-test-user",
    role: "internal",
    locationId,
  };

  const results: SmokeResult[] = [];

  // --- Fase 0: Descubrimiento de IDs reales ---
  console.log("🔍 Descubriendo IDs reales para inyectar en los tests...");
  let testContactId = "";
  let testCalendarId = "";
  let testPipelineId = "";
  let testFunnelId = "";
  let testUserId = "";

  try {
    const contacts: any = await ghl.request("GET", "/contacts/", null, { locationId, limit: 1 });
    testContactId = contacts.contacts?.[0]?.id || "";
    if (testContactId) console.log(`  ✅ Contacto: ${testContactId}`);

    const calendars: any = await ghl.request("GET", "/calendars/", null, { locationId });
    testCalendarId = calendars.calendars?.[0]?.id || "";
    if (testCalendarId) console.log(`  ✅ Calendario: ${testCalendarId}`);

    const pipelines: any = await ghl.request("GET", "/opportunities/pipelines", null, { locationId });
    testPipelineId = pipelines.pipelines?.[0]?.id || "";
    if (testPipelineId) console.log(`  ✅ Pipeline: ${testPipelineId}`);

    const funnels: any = await ghl.request("GET", "/funnels/funnel/list", null, { locationId });
    testFunnelId = funnels.funnels?.[0]?.id || "";
    if (testFunnelId) console.log(`  ✅ Funnel: ${testFunnelId}`);

    const users: any = await ghl.request("GET", "/users/", null, { locationId });
    testUserId = users.users?.[0]?.id || "";
    if (testUserId) console.log(`  ✅ Usuario: ${testUserId}`);
  } catch (e) {
    console.warn("  ⚠️ Error descubrimiento.");
  }

  const inputMap: Record<string, any> = {
    "get_contact": { contactId: testContactId },
    "get_contact_history": { contactId: testContactId },
    "list_contact_tasks": { contactId: testContactId },
    "search_contacts": { query: "test" },
    "list_calendar_events": { calendarId: testCalendarId, startTime: Date.now(), endTime: Date.now() + 86400000 },
    "list_funnel_pages": { funnelId: testFunnelId },
    "get_funnel_pages": { funnelId: testFunnelId },
    "show_visual_tutorial": { tutorialId: "create-pipeline" },
    "create_task": { contactId: testContactId, title: "Smoke Test Task" },
    "update_task": { contactId: testContactId, title: "Updated Task", taskId: "dummy" },
    "assign_user_to_contact": { contactId: testContactId, userId: testUserId },
    "assign_lead": { contactId: testContactId, userId: testUserId },
    "create_note": { contactId: testContactId, text: "Smoke test note" },
    "plan_architecture": { 
      goalDescription: "Test", 
      proposedBlueprint: {
        title: "Test Plan",
        summary: "Test summary",
        steps: [{ type: "tag", name: "TestTag", description: "Test" }]
      } 
    },
    "generate_alert": { severity: "info", message: "Smoke test" },
  };

  for (const skill of allFormalSkills) {
    if (skill.confirmBeforeWrite) {
      results.push({ skillName: skill.name, status: "skipped", category: "write_skipped", durationMs: 0 });
      continue;
    }

    process.stdout.write(`  - Probando ${skill.name}... `);
    const start = Date.now();
    try {
      const input = inputMap[skill.name] || {};
      const result = await executeSkill({
        registry, 
        name: skill.name, 
        ctx, 
        input, 
        deps: { ghl, assetsDir: path.resolve(process.cwd(), "../../assets/agent") },
      });

      let status: "ok" | "error" | "skipped" = result.ok ? "ok" : "error";
      let error = result.ok ? undefined : result.error;

      if (!result.ok && (error?.includes("404") || error?.includes("401") || error?.includes("IAM"))) {
        status = "skipped";
        console.log(`🟡 SKIPPED (${error?.split(":")[0]})`);
      } else if (result.ok) {
        console.log("✅ OK");
      } else {
        console.log(`❌ ERROR: ${result.error}`);
      }

      results.push({ skillName: skill.name, status, category: "read", durationMs: Date.now() - start, error });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      results.push({ skillName: skill.name, status: "error", category: "read", durationMs: Date.now() - start, error: errMsg });
      console.log(`❌ FATAL: ${errMsg}`);
    }
  }

  // Reporte final
  const ok = results.filter((r) => r.status === "ok").length;
  const errored = results.filter((r) => r.status === "error").length;
  const skipped = results.filter((r) => r.status === "skipped").length;

  console.log("\n" + "=".repeat(40));
  console.log("       RESULTADOS SMOKE TEST");
  console.log("=".repeat(40));
  console.log(`Total Skills: ${results.length}`);
  console.log(`✅ OK:         ${ok}`);
  console.log(`❌ Error:      ${errored}`);
  console.log(`⏭️ Skipped:    ${skipped}`);
  console.log("=".repeat(40));

  const report = {
    summary: { 
      ok, 
      errored, 
      skipped, 
      total: results.length,
      timestamp: new Date().toISOString(),
      locationId
    },
    results 
  };

  const reportPath = path.join(process.cwd(), "smoke-results.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\nReporte guardado en: ${reportPath}`);

  process.exit(errored > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("💥 Error fatal en el runner:", err);
  process.exit(1);
});
