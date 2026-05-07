/**
 * ╔══════════════════════════════════════════════════════╗
 * ║  GRAVITY — Telegram Bot + GHL Function Calling       ║
 * ║  (Fase 1 — consume SkillsRegistry vía @inteligencia/core) ║
 * ╚══════════════════════════════════════════════════════╝
 */

import TelegramBot from "node-telegram-bot-api";
import express from "express";
import cron from "node-cron";
import {
  loadConfig,
  createGhlClient,
  loadAgentPersona,
  createAgentRuntime,
  createSkillsRegistry,
  type ChatMessage,
  allFormalSkills,
} from "@inteligencia/core";

// ─── Configuración ─────────────────────────────────────────
const config = loadConfig();

if (!config.telegramBotToken) {
  throw new Error("TELEGRAM_BOT_TOKEN es requerido para el adaptador de Telegram. Verificar .env.");
}

const bot = new TelegramBot(config.telegramBotToken, { polling: true });
let adminChatId: number | string | null = config.adminChatId;

const ghlClient = createGhlClient({ ...config.ghl, locationId: config.ghl.locationId });
const systemPrompt = loadAgentPersona(config.assetsDir);

// ─── Skills Registry ───────────────────────────────────────
// Registrar todas las skills formales del core
const skillsRegistry = createSkillsRegistry();
skillsRegistry.registerAll(allFormalSkills);
const totalSkills = skillsRegistry.list().length;

// ─── Runtime ───────────────────────────────────────────────
const runtime = createAgentRuntime({
  apiKeys: config.geminiApiKeys,
  systemPrompt,
  skillsRegistry,
  skillDeps: { ghl: ghlClient },
  sessionContext: {
    userId: "admin",
    role: "internal",
    locationId: config.ghl.locationId,
  },
});

// ─── Helpers Telegram ──────────────────────────────────────
async function sendSplitMessage(chatId: number | string, text: string): Promise<void> {
  // ─── Post-procesado para Telegram ──────────────────────────
  // Convertir tags especiales en texto legible o eliminarlos
  let cleanText = text
    .replace(/<thought>[\s\S]*?<\/thought>/g, "") // Ocultar pensamientos
    .replace(/<tutor-insight>([\s\S]*?)<\/tutor-insight>/g, (match, p1) => {
       try {
         const data = JSON.parse(p1);
         return `\n💡 *INSIGHT ESTRATÉGICO*\n*Concepto:* ${data.concept}\n*Explicación:* ${data.explanation}\n*Valor:* ${data.strategicValue}\n`;
       } catch { return "\n💡 *Marketing Insight detectado.*\n"; }
    })
    .replace(/<action-proposal>([\s\S]*?)<\/action-proposal>/g, (match, p1) => {
       try {
         const data = JSON.parse(p1);
         return `\n🏗️ *PROPUESTA ARQUITECTÓNICA*\n*Título:* ${data.title}\n*Resumen:* ${data.summary}\n*(Ver detalles en el Dashboard Web)*\n`;
       } catch { return "\n🏗️ *Propuesta de arquitectura disponible.*\n"; }
    })
    .replace(/<tutorial-guide>([\s\S]*?)<\/tutorial-guide>/g, (match, p1) => {
       try {
         const data = JSON.parse(p1);
         const steps = (data.steps || []).map((s: any, i: number) => `${i+1}. ${s.caption}`).join("\n");
         return `\n📖 *GUÍA PASO A PASO: ${data.title}*\n${data.description}\n\n${steps}\n`;
       } catch { return "\n📖 *Tutorial disponible.*\n"; }
    })
    .replace(/<action-log>[\s\S]*?<\/action-log>/g, "") // Ocultar logs técnicos
    .trim();

  const limit = 4000;
  for (let i = 0; i < cleanText.length; i += limit) {
    const chunk = cleanText.substring(i, i + limit);
    await bot
      .sendMessage(chatId, chunk, { parse_mode: "Markdown" })
      .catch(() =>
        bot.sendMessage(chatId, chunk).catch((e) => console.error("Telegram Error:", e.message)),
      );
  }
}

// ─── Estado de conversación ────────────────────────────────
const conversationHistory: Record<string, ChatMessage[]> = {};

bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const isAudio = !!msg.voice;
  const text = msg.text;

  if (!text && !isAudio) return;

  if (!adminChatId) {
    adminChatId = chatId;
    bot.sendMessage(
      chatId,
      "👑 *Te he registrado como el Administrador principal.* Recibirás alertas y el resumen diario en este chat.",
      { parse_mode: "Markdown" },
    );
  }

  const key = String(chatId);
  if (!conversationHistory[key]) conversationHistory[key] = [];
  const history = conversationHistory[key];
  let reply = "";

  try {
    if (isAudio && msg.voice) {
      console.log(`🎤 [Audio]`);
      bot.sendChatAction(chatId, "typing");
      const fileLink = await bot.getFileLink(msg.voice.file_id);
      const audioRes = await fetch(fileLink);
      const arrayBuffer = await audioRes.arrayBuffer();
      const base64Audio = Buffer.from(arrayBuffer).toString("base64");
      const multimodalContent = [
        { text: "El usuario envió esta nota de voz. Escúchala y responde o ejecuta acciones en el CRM según pida:" },
        { inlineData: { data: base64Audio, mimeType: "audio/ogg" } },
      ];
      reply = await runtime.process(multimodalContent as any, history);
      history.push({ role: "user", content: "*(Nota de voz procesada)*" });
    } else if (text) {
      console.log(`📩 [Texto]: ${text}`);
      bot.sendChatAction(chatId, "typing");
      reply = await runtime.process(text, history);
      history.push({ role: "user", content: text });
    }

    history.push({ role: "assistant", content: reply });
    if (history.length > 20) history.splice(0, history.length - 20);

    await sendSplitMessage(chatId, reply);
  } catch (e: any) {
    console.error("❌ Error global:", e);
    bot
      .sendMessage(chatId, "⚠️ Ocurrió un error en el servidor principal.")
      .catch((err) => console.error(err.message));
  }
});

// ─── Comandos ──────────────────────────────────────────────
bot.onText(/\/start/, (msg) => {
  conversationHistory[String(msg.chat.id)] = [];
  bot
    .sendMessage(
      msg.chat.id,
      "🚀 *Gravity Online.*\n\nEstoy conectado a tu CRM (Contactos, Workflows, Calendarios).",
      { parse_mode: "Markdown" },
    )
    .catch((e) => console.error(e.message));
});

bot.onText(/\/clear/, (msg) => {
  conversationHistory[String(msg.chat.id)] = [];
  bot.sendMessage(msg.chat.id, "🧹 *Memoria borrada.*", { parse_mode: "Markdown" }).catch((e) =>
    console.error(e.message),
  );
});

bot.onText(/\/report/, (msg) => {
  bot.sendMessage(msg.chat.id, "🔄 *Generando tu Daily Briefing...*", { parse_mode: "Markdown" }).catch(
    (e) => console.error(e.message),
  );
  void sendDailyBriefing();
});

// ─── Daily Briefing ────────────────────────────────────────
async function sendDailyBriefing(): Promise<void> {
  if (!adminChatId) {
    console.log("No hay admin configurado. Saltando Daily Briefing.");
    return;
  }
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    // Usar skills del registry directamente para obtener data del briefing
    const deps = { ghl: ghlClient };
    const ctx = { userId: "admin", role: "internal" as const, locationId: config.ghl.locationId };

    const calendarsSkill = skillsRegistry.get("get_calendars");
    const eventsSkill = skillsRegistry.get("get_calendar_events");
    const oppsSkill = skillsRegistry.get("search_opportunities");

    let events: any[] = [];
    if (calendarsSkill && eventsSkill) {
      const calendarsRes: any = await calendarsSkill.execute(ctx, {}, deps);
      const calendars = calendarsRes.ok ? (calendarsRes.data?.calendars || []) : [];
      for (const cal of calendars) {
        try {
          const evts: any = await eventsSkill.execute(
            ctx,
            { calendarId: cal.id, startTime: today.getTime(), endTime: endOfDay.getTime() },
            deps,
          );
          if (evts.ok && evts.data?.events) events = events.concat(evts.data.events);
        } catch {
          /* no-op */
        }
      }
    }

    let opps: any[] = [];
    if (oppsSkill) {
      const oppsRes: any = await oppsSkill.execute(ctx, { status: "open", limit: 10 }, deps);
      opps = oppsRes.ok ? (oppsRes.data?.opportunities || []) : [];
    }

    const rawData = `Hoy es ${today.toLocaleDateString()}. Citas agendadas hoy: ${events.length}. Oportunidades abiertas recientes: ${opps.length}. Datos CRUDOS Citas: ${JSON.stringify(events.slice(0, 3))} / Oportunidades: ${JSON.stringify(opps.slice(0, 3))}`;

    const prompt = `Eres Gravity, Mentor de Marketing y Automatización de Mario. Genera un "Daily Briefing" corto, enérgico y proactivo.
1. Resume las citas de hoy y oportunidades abiertas.
2. Agrega el "Tip Ouroboros del Día": Un consejo de marketing muy potente.
3. Termina proponiéndome desarrollar UNA herramienta nueva de la API de GoHighLevel hoy (ej. notas, custom fields, pipelines) para hacer crecer tu propio cerebro (El Ciclo Ouroboros).

Datos:
${rawData}`;

    const text = await runtime.generate(prompt);
    await sendSplitMessage(adminChatId, text);
  } catch (error) {
    console.error("Error en Daily Briefing:", error);
  }
}

cron.schedule("0 8 * * *", () => {
  console.log("⏰ Ejecutando Daily Briefing...");
  void sendDailyBriefing();
});

// ─── Webhook server ────────────────────────────────────────
const app = express();
app.use(express.json());

app.post("/webhook", async (req, res) => {
  res.status(200).send("OK");
  if (!adminChatId) return;
  try {
    const payloadStr = JSON.stringify(req.body, null, 2).substring(0, 1000);
    const prompt = `Alerta en tiempo real: Entró un Webhook de GoHighLevel. Lee estos datos JSON y redacta un mensaje MUY CORTO (max 2 lineas) informando a Mario de esto (ej. entró un pago, un contacto nuevo, o tag). Si no entiendes el payload, solo di que llegó un webhook.

Datos: ${payloadStr}`;
    const text = await runtime.generate(prompt);
    await sendSplitMessage(adminChatId, `🔔 *Alerta CRM Webhook*\n${text}`);
  } catch (e: any) {
    console.error("❌ Webhook Error:", e.message);
  }
});

app.listen(config.webhookPort, () => {
  console.log(`🌐 Servidor Express para Webhooks corriendo en puerto ${config.webhookPort}`);
});

console.log(`
╔══════════════════════════════════════════════════════╗
║      🚀 GRAVITY BOT — CRM CONECTADO                ║
╠══════════════════════════════════════════════════════╣
║  Gemini:       ✅ ${config.geminiApiKeys.length} Keys                           ║
║  Skills:       ${totalSkills} formal skills loaded                     ║
║  Proactivo:    ON (Cron 08:00 AM + Port ${config.webhookPort})      ║
╚══════════════════════════════════════════════════════╝
`);
