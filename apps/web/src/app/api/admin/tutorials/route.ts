import { z } from "zod";
import { NextResponse } from "next/server";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getAuthedSession, AuthError } from "@/lib/auth-guard";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";
import { logger } from "@/lib/logger";

const MANIFEST_PATH = path.resolve(process.cwd(), "public/visual-mapping/manifest.json");

const stepSchema = z.object({
  image: z.string().min(1),
  caption: z.string().min(1),
});

const tutorialSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  steps: z.array(stepSchema).min(1),
});

const categorySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  tutorials: z.array(tutorialSchema),
});

const manifestSchema = z.object({
  version: z.number().int().min(1).optional(),
  updatedAt: z.string().optional(),
  categories: z.array(categorySchema),
});

export async function GET() {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo personal interno puede acceder", 403);
    }
    const raw = readFileSync(MANIFEST_PATH, "utf-8");
    return NextResponse.json(JSON.parse(raw));
  } catch (err) {
    return handleApiError(err, "/api/admin/tutorials GET");
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo personal interno puede realizar cambios", 403);
    }

    const validated = await parseJsonBody(req, manifestSchema);
    const toWrite = { ...validated, updatedAt: new Date().toISOString() };
    writeFileSync(MANIFEST_PATH, JSON.stringify(toWrite, null, 2), "utf-8");

    logger.info(
      { userId: session.userId, categories: validated.categories.length },
      "Manifest de tutoriales actualizado",
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "/api/admin/tutorials POST");
  }
}
