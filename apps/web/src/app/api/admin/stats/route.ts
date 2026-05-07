import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { conversations, lessons, actionLogs } from "@/lib/db/schema";
import { count, eq, sql, desc } from "drizzle-orm";
import { getAuthedSession, handleAuthError, AuthError } from "@/lib/auth-guard";

export async function GET(_req: Request) {
  try {
    const session = await getAuthedSession();

    // Security check: Only internal staff can see aggregate stats
    if (session.role !== "internal") {
      return NextResponse.json({ error: "No tienes permisos de administrador" }, { status: 403 });
    }

    // Parallel counts
    const [
      convCountRes,
      locationCountRes,
      actionLogCountRes,
      lessonsPendingRes,
      lessonsApprovedRes,
      lessonsRejectedRes,
      recentConvs
    ] = await Promise.all([
      db.select({ value: count() }).from(conversations).get(),
      db.select({ value: sql`count(distinct ${conversations.locationId})` }).from(conversations).get(),
      db.select({ value: count() }).from(actionLogs).get(),
      db.select({ value: count() }).from(lessons).where(eq(lessons.status, "pending")).get(),
      db.select({ value: count() }).from(lessons).where(eq(lessons.status, "approved")).get(),
      db.select({ value: count() }).from(lessons).where(eq(lessons.status, "rejected")).get(),
      db
        .select({
          id: conversations.id,
          title: conversations.title,
          locationId: conversations.locationId,
          createdAt: conversations.createdAt,
        })
        .from(conversations)
        .orderBy(desc(conversations.createdAt))
        .limit(10)
        .all(),
    ]);

    const totalLocations = Number(locationCountRes?.value ?? 0);

    return NextResponse.json({
      totalConversations: convCountRes?.value || 0,
      totalLocations,
      totalActionLogs: actionLogCountRes?.value || 0,
      totalLessons: {
        pending: lessonsPendingRes?.value || 0,
        approved: lessonsApprovedRes?.value || 0,
        rejected: lessonsRejectedRes?.value || 0,
      },
      recentConversations: recentConvs || [],
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) return handleAuthError(error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
