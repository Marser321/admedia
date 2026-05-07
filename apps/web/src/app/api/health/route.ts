import { NextResponse } from "next/server";
import { allCriticalChecksOk, checkDatabase, checkMemory } from "@/lib/health-checks";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks = {
    db: await checkDatabase(),
    memory: checkMemory(),
  };

  const allOk = allCriticalChecksOk(checks);

  return NextResponse.json(
    {
      status: allOk ? "ok" : "degraded",
      kind: "liveness",
      checks,
      timestamp: new Date().toISOString(),
      version: "0.1.0-uroboros-v2",
    },
    { status: allOk ? 200 : 503 },
  );
}
