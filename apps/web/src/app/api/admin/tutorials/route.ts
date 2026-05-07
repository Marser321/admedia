import { NextResponse } from "next/server";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getAuthedSession, AuthError, handleAuthError } from "@/lib/auth-guard";

const MANIFEST_PATH = path.resolve(process.cwd(), "public/visual-mapping/manifest.json");

export async function GET() {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") throw new AuthError("Solo personal interno puede acceder", 403);
    const raw = readFileSync(MANIFEST_PATH, "utf-8");
    return NextResponse.json(JSON.parse(raw));
  } catch (e) {
    if (e instanceof AuthError) return handleAuthError(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") throw new AuthError("Solo personal interno puede realizar cambios", 403);
    
    const body = await req.json();
    
    // Validación mínima — el manifest debe tener categories array
    if (!body || !Array.isArray(body.categories)) {
      return NextResponse.json({ error: "Manifest inválido: falta array de categorías" }, { status: 400 });
    }
    
    body.updatedAt = new Date().toISOString();
    writeFileSync(MANIFEST_PATH, JSON.stringify(body, null, 2), "utf-8");
    
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return handleAuthError(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 });
  }
}
