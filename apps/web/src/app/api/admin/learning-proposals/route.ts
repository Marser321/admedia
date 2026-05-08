import { auth } from "@/auth";
import { db } from "@/lib/db";
import { learningProposals } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { queryAll } from "@/lib/db/query-helpers";

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "internal") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const proposals = await queryAll(db
    .select()
    .from(learningProposals)
    .orderBy(desc(learningProposals.generatedAt))
  );

  return NextResponse.json(proposals);
}
