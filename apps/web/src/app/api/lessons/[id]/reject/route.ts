import { auth } from "@/auth";
import { createFtsLessonStore } from "@inteligencia/core";
import Database from "better-sqlite3";
import { NextResponse } from "next/server";

const sqlite = new Database("sqlite.db");

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "internal") {
    return NextResponse.json({ error: "Solo internos" }, { status: 403 });
  }

  const { id } = await params;
  const store = createFtsLessonStore(sqlite);
  await store.reject(id);

  return NextResponse.json({ ok: true });
}
