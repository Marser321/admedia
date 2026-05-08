import { NextResponse } from "next/server";
import { runGapDetection } from "@/lib/skill-suggestions/detector";
import { validateCronRequest } from "@/lib/cron-auth";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const cronAuthError = validateCronRequest(req);
    if (cronAuthError) return cronAuthError;

    const results = await runGapDetection();

    return NextResponse.json({
      success: true,
      ...results
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "[SkillGap Cron] Fatal error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
