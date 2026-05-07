import { auth } from "@/auth";
import { createFtsLessonStore } from "@inteligencia/core";
import Database from "better-sqlite3";
import { NextResponse } from "next/server";
import { requireConfirmedJson } from "@/lib/confirmation";

const sqlite = new Database("sqlite.db");

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "internal") {
    return NextResponse.json({ error: "Solo internos pueden aprobar" }, { status: 403 });
  }

  const { id } = await params;
  const confirmation = await requireConfirmedJson<{
    editedContent?: unknown;
    visibility?: unknown;
  }>(req);
  if (!confirmation.ok) return confirmation.response;

  const { editedContent, visibility } = confirmation.body;

  if (typeof editedContent !== "string" || editedContent.trim().length === 0) {
    return NextResponse.json({ error: "editedContent requerido" }, { status: 400 });
  }

  const store = createFtsLessonStore(sqlite);
  const candidate = await store.getCandidate(id);
  if (!candidate) {
    return NextResponse.json({ error: "Lección no encontrada" }, { status: 404 });
  }

  const approved = await store.approve(
    id,
    session.user.id,
    editedContent,
    visibility === "private" ? "private" : "cross-tenant"
  );

  return NextResponse.json({ approved });
}
