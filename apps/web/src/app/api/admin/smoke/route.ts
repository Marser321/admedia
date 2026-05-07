import { NextResponse } from "next/server";
import { getAuthedSession, handleAuthError, AuthError } from "@/lib/auth-guard";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const REPORT_PATH = path.resolve(process.cwd(), "../../packages/core/smoke-results.json");

let lastRunAt: number | null = null;
const COOLDOWN_MS = 30_000;

export async function GET(_req: Request) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo personal interno puede ver el estado de salud", 403);
    }

    if (!fs.existsSync(REPORT_PATH)) {
      return NextResponse.json({ 
        summary: { total: 0, ok: 0, errored: 0, skipped: 0 }, 
        results: [],
        lastRun: null
      });
    }

    const data = JSON.parse(fs.readFileSync(REPORT_PATH, "utf-8"));
    return NextResponse.json(data);
  } catch (error: unknown) {
    if (error instanceof AuthError) return handleAuthError(error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function POST(_req: Request) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo personal interno puede ejecutar el smoke test", 403);
    }

    if (lastRunAt && Date.now() - lastRunAt < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - (Date.now() - lastRunAt)) / 1000);
      return NextResponse.json(
        { error: `Otro smoke en proceso. Esperá ${waitSec}s antes de relanzar.` },
        { status: 429 },
      );
    }
    lastRunAt = Date.now();

    // Disparar proceso en background
    const coreDir = path.resolve(process.cwd(), "../../packages/core");
    
    // Usamos npx tsx para asegurar que esté disponible
    const child = spawn("npm", ["run", "smoke"], {
      cwd: coreDir,
      detached: true,
      stdio: "ignore",
      shell: true
    });

    child.unref();

    return NextResponse.json({ 
      message: "Smoke test iniciado en background",
      status: "running"
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) return handleAuthError(error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
