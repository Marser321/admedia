import { auth } from "@/auth";
import { db } from "@/lib/db";
import { skillSuggestions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { generateSkillStub } from "@/lib/skill-suggestions/scaffolder";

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
    .update(skillSuggestions)
    .set({ 
      status, 
      rejectReason,
      reviewedBy: session.user.id,
      reviewedAt: new Date()
    })
    .where(eq(skillSuggestions.id, id));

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

  const suggestion = await db.query.skillSuggestions.findFirst({
    where: eq(skillSuggestions.id, id)
  });

  if (!suggestion) {
    return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  }

  const scaffold = generateSkillStub({
    name: suggestion.suggestedName,
    description: suggestion.description,
    ghlEndpoint: suggestion.ghlEndpointGuess || undefined,
    exampleInput: suggestion.exampleInput || undefined
  });

  return NextResponse.json(scaffold);
}
