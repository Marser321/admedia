import { auth } from "@/auth";
import { createFtsLessonStore } from "@inteligencia/core";
import Database from "better-sqlite3";
import { NextResponse } from "next/server";

const sqlite = new Database("sqlite.db");

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "internal") {
    return NextResponse.json({ error: "Solo internos" }, { status: 403 });
  }

  const store = createFtsLessonStore(sqlite);
  const lessons = await store.listPending();

  return NextResponse.json({ lessons });
}
