import { auth } from "@/auth";
import { db } from "@/lib/db";
import { learningProposals } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { applyProposal } from "@/lib/learning-pipeline/applier";
import { requireConfirmedJson } from "@/lib/confirmation";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (session?.user?.role !== "internal") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { status, rejectReason } = await req.json();

  await db
    .update(learningProposals)
    .set({ 
      status, 
      rejectReason,
      reviewedBy: session.user.id,
      reviewedAt: new Date()
    })
    .where(eq(learningProposals.id, id));

  return NextResponse.json({ success: true });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (session?.user?.role !== "internal") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const confirmation = await requireConfirmedJson<{ diff?: unknown }>(req);
  if (!confirmation.ok) return confirmation.response;

  const { diff } = confirmation.body;

  try {
    const version = await applyProposal(id, session.user.id, typeof diff === "string" ? diff : undefined);
    return NextResponse.json({ success: true, version });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
