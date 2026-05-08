import { auth } from "@/auth";
import { db } from "@/lib/db";
import { securityEvents, users } from "@/lib/db/schema";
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
    const events = await queryAll(db
      .select({
        id: securityEvents.id,
        type: securityEvents.type,
        userId: securityEvents.userId,
        userEmail: users.email,
        locationId: securityEvents.locationId,
        ip: securityEvents.ip,
        metadata: securityEvents.metadata,
        createdAt: securityEvents.createdAt,
      })
      .from(securityEvents)
      .leftJoin(users, eq(securityEvents.userId, users.id))
      .orderBy(desc(securityEvents.createdAt))
      .limit(100)
    );

    return NextResponse.json(events);
  } catch (error: unknown) {
    if (isMissingSqliteTableError(error)) {
      return NextResponse.json({
        events: [],
        warning: "Schema de security events no inicializado. Ejecuta db:push o reinicia la app para aplicar ensureAppSchema.",
      });
    }
    throw error;
  }
}
