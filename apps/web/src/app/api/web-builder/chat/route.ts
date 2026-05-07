import { NextResponse } from "next/server";
import { getAuthedSession, handleAuthError } from "@/lib/auth-guard";

export async function POST(req: Request) {
  try {
    await getAuthedSession();

    // Demo Phase: Force 503 so the frontend SplitPanel component
    // catches it and uses its smart contextual fallback for the Web Builder
    return NextResponse.json(
      { error: "Core engine no disponible. Usando fallback local." },
      { status: 503 },
    );
  } catch (error: unknown) {
    if (error && typeof error === "object" && "statusCode" in error) {
      return handleAuthError(error);
    }
    throw error;
  }
}
