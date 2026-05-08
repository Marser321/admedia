import { z } from "zod";
import { db } from "@/lib/db";
import { skillSuggestions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { generateSkillStub } from "@/lib/skill-suggestions/scaffolder";
import { getAuthedSession, AuthError } from "@/lib/auth-guard";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";
import { logger } from "@/lib/logger";

const patchBodySchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "implemented"]),
  rejectReason: z.string().max(500).optional().nullable(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo usuarios internos", 403);
    }
    const { id } = await params;
    const { status, rejectReason } = await parseJsonBody(req, patchBodySchema);

    await db
      .update(skillSuggestions)
      .set({
        status,
        rejectReason: rejectReason ?? null,
        reviewedBy: session.userId,
        reviewedAt: new Date(),
      })
      .where(eq(skillSuggestions.id, id));

    logger.info({ skillSuggestionId: id, status, reviewedBy: session.userId }, "skill_suggestion actualizada");
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err, "/api/admin/skill-gaps/[id] PATCH");
  }
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo usuarios internos", 403);
    }
    const { id } = await params;

    const suggestion = await db.query.skillSuggestions.findFirst({
      where: eq(skillSuggestions.id, id),
    });
    if (!suggestion) {
      return NextResponse.json({ error: "No encontrada" }, { status: 404 });
    }

    const exampleInput =
      suggestion.exampleInput && typeof suggestion.exampleInput === "object"
        ? JSON.stringify(suggestion.exampleInput)
        : undefined;

    const scaffold = generateSkillStub({
      name: suggestion.suggestedName,
      description: suggestion.description,
      ghlEndpoint: suggestion.ghlEndpointGuess || undefined,
      exampleInput,
    });

    return NextResponse.json(scaffold);
  } catch (err) {
    return handleApiError(err, "/api/admin/skill-gaps/[id] POST");
  }
}
