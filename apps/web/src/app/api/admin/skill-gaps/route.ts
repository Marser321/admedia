import { auth } from "@/auth";
import { db } from "@/lib/db";
import { skillSuggestions } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { isMissingSqliteTableError } from "@/lib/db/ensure-app-schema";
import { queryAll } from "@/lib/db/query-helpers";

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "internal") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const suggestions = await queryAll(db
      .select()
      .from(skillSuggestions)
      .orderBy(desc(skillSuggestions.occurrences), desc(skillSuggestions.createdAt))
    );

    return NextResponse.json(suggestions);
  } catch (error: unknown) {
    if (isMissingSqliteTableError(error)) {
      return NextResponse.json({
        suggestions: [],
        warning: "Schema de skill suggestions no inicializado. Ejecuta db:push o reinicia la app para aplicar ensureAppSchema.",
      });
    }
    throw error;
  }
}
