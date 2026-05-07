import { auth } from "@/auth";
import { db } from "@/lib/db";
import { learningProposals } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "internal") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const proposals = await db
    .select()
    .from(learningProposals)
    .orderBy(desc(learningProposals.generatedAt))
    .all();

  return NextResponse.json(proposals);
}
