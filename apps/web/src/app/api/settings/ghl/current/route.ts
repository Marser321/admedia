import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { getAuthedSession, handleAuthError } from "@/lib/auth-guard";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await getAuthedSession();
    const user = await db.query.users.findFirst({
      where: eq(users.id, session.userId),
    });

    return NextResponse.json({
      locationId: user?.locationId || session.locationId || process.env.GHL_LOCATION_ID || "",
      hasKey: !!user?.ghlAccessToken,
      source: user?.ghlAccessToken ? "stored" : "env",
    });
  } catch (error) {
    try {
      return handleAuthError(error);
    } catch {
      // fall through to generic 500 below
    }
    return NextResponse.json({ error: "Error fetching settings" }, { status: 500 });
  }
}
