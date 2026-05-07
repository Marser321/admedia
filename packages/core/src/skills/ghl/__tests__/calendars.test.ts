import { describe, it, expect, vi } from "vitest";
import { listCalendars, listCalendarEvents, createAppointment, skills } from "../calendars.js";
import { createSkillsRegistry } from "../../registry.js";
import type { GhlClient } from "../../../ghl/client.js";
import type { SessionContext } from "../../types.js";

function makeMockGhl(opts: { response?: unknown; throws?: Error } = {}) {
  const calls: { method: string; endpoint: string; body: unknown }[] = [];
  const client: GhlClient = {
    locationId: "loc_global",
    async request(method, endpoint, body) {
      calls.push({ method, endpoint, body });
      if (opts.throws) throw opts.throws;
      return (opts.response ?? { success: true }) as any;
    },
  };
  return { client, calls };
}

const ctx: SessionContext = { userId: "u1", role: "internal", locationId: "loc_42", scopes: ["*"] };

describe("Skills: Calendars", () => {
  it("list_calendars: devuelve data sin confirmación", async () => {
    const { client, calls } = makeMockGhl({ response: { calendars: [{ id: "c1" }] } });
    const r = await listCalendars.execute(ctx, {}, { ghl: client });
    expect(r.ok).toBe(true);
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
  });

  it("list_calendar_events: pasa calendarId y locationId", async () => {
    const { client, calls } = makeMockGhl({ response: { events: [] } });
    const r = await listCalendarEvents.execute(ctx, { calendarId: "cal_1" }, { ghl: client });
    expect(r.ok).toBe(true);
    expect(calls.length).toBe(1);
  });

  it("create_appointment: primer call devuelve pendingConfirmation", async () => {
    const { client, calls } = makeMockGhl();
    const r = await createAppointment.execute(
      ctx,
      { calendarId: "c1", contactId: "ct1", startTime: "2026-06-01T10:00:00Z" },
      { ghl: client },
    );
    expect(r.ok).toBe(false);
    expect(r.pendingConfirmation).toBeDefined();
    expect(calls.length).toBe(0);
  });

  it("create_appointment: confirmed=true ejecuta POST", async () => {
    const { client, calls } = makeMockGhl({ response: { id: "evt_1" } });
    const r = await createAppointment.execute(
      { ...ctx, confirmed: true },
      { calendarId: "c1", contactId: "ct1", startTime: "2026-06-01T10:00:00Z" },
      { ghl: client },
    );
    expect(r.ok).toBe(true);
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("POST");
  });

  it("Las 3 skills se registran en registry", () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    expect(reg.list().length).toBe(3);
  });
});
