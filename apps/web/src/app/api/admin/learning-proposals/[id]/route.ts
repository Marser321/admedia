import { z } from "zod";
import { db } from "@/lib/db";
import { learningProposals } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { applyProposal } from "@/lib/learning-pipeline/applier";
import { requireConfirmedJson } from "@/lib/confirmation";
import { getAuthedSession, AuthError } from "@/lib/auth-guard";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";
import { logger } from "@/lib/logger";

const patchBodySchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "edited_and_applied"]),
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
      .update(learningProposals)
      .set({
        status,
        rejectReason: rejectReason ?? null,
        reviewedBy: session.userId,
        reviewedAt: new Date(),
      })
      .where(eq(learningProposals.id, id));

    logger.info(
      { proposalId: id, status, reviewedBy: session.userId },
      "learning_proposal actualizada",
    );
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err, "/api/admin/learning-proposals/[id] PATCH");
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo usuarios internos", 403);
    }
    const { id } = await params;

    // Doble confirmación obligatoria para aplicar cambios al SOUL.md / GLOBAL_RULES.md
    const confirmation = await requireConfirmedJson<{ diff?: unknown }>(req);
    if (!confirmation.ok) return confirmation.response;

    const { diff } = confirmation.body;
    const editedDiff = typeof diff === "string" ? diff : undefined;

    const version = await applyProposal(id, session.userId, editedDiff);
    logger.info(
      { proposalId: id, versionId: version.id, appliedBy: session.userId },
      "learning_proposal aplicada — nueva versión del prompt",
    );
    return NextResponse.json({ success: true, version });
  } catch (err) {
    return handleApiError(err, "/api/admin/learning-proposals/[id] POST");
  }
}
