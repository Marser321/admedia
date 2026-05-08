import { NextResponse } from "next/server";
import { validateCronRequest } from "@/lib/cron-auth";
import { runWeeklyCollection } from "@/lib/learning-pipeline/collector";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const cronAuthError = validateCronRequest(req);
    if (cronAuthError) return cronAuthError;

    const result = await runWeeklyCollection();
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "[LearningCollector Cron] Fatal error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
