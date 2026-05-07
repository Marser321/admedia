import { NextResponse } from "next/server";

export async function requireConfirmedJson<T extends Record<string, unknown>>(
  req: Request,
): Promise<{ ok: true; body: T } | { ok: false; response: Response }> {
  const body = (await req.json().catch(() => ({}))) as T & { confirmed?: unknown };
  if (body.confirmed !== true) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Confirmacion explicita requerida", requiresConfirmation: true },
        { status: 409 },
      ),
    };
  }

  return { ok: true, body };
}
