import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { isNotNull, sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "internal") {
    return NextResponse.json({ error: "Solo administradores" }, { status: 403 });
  }

  try {
    // Obtener todas las locationIds únicas registradas en los usuarios
    const locations = await db
      .select({ 
        locationId: users.locationId, 
        name: sql<string>`MAX(${users.name})`, 
        email: sql<string>`MAX(${users.email})` 
      })
      .from(users)
      .where(isNotNull(users.locationId))
      .groupBy(users.locationId);

    return NextResponse.json({ locations });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
