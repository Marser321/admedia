/**
 * POST /api/webhooks/ghl — Receptor de webhooks de GoHighLevel.
 *
 * Flujo Fase 26:
 * 1. Validar firma HMAC-SHA256 (seguridad)
 * 2. Ingestar el evento en DB (persist fast)
 * 3. Devolver 200 OK INMEDIATAMENTE
 * 4. Procesar asíncronamente vía webhookDispatcher (dispatcher → handlers)
 */

import { NextResponse } from "next/server";
import { verifyGhlWebhookSignature } from "@/lib/ghl-webhook-signature";
import { webhookDispatcher } from "@/lib/webhooks/dispatcher";
import { logger } from "@/lib/logger";

export type GhlWebhookPayload = Record<string, unknown> & {
  type?: unknown;
  locationId?: unknown;
  location?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseWebhookPayload(rawBody: string): GhlWebhookPayload | null {
  try {
    const parsed = JSON.parse(rawBody) as unknown;
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function extractLocationId(payload: GhlWebhookPayload): string | null {
  if (typeof payload.locationId === "string" && payload.locationId.trim().length > 0) {
    return payload.locationId;
  }

  if (isRecord(payload.location) && typeof payload.location.id === "string" && payload.location.id.trim().length > 0) {
    return payload.location.id;
  }

  return null;
}

function extractEventType(payload: GhlWebhookPayload): string {
  return typeof payload.type === "string" && payload.type.trim().length > 0
    ? payload.type
    : "Unknown";
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    
    // 1. Validar firma HMAC (D-SEC)
    const verification = verifyGhlWebhookSignature(rawBody, req.headers);
    if (!verification.ok) {
      logger.warn("Unauthorized webhook attempt: invalid signature");
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const payload = parseWebhookPayload(rawBody);
    if (!payload) {
      logger.warn("GHL webhook rejected: invalid JSON payload");
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    // 2. Extraer locationId (GHL puede mandarlo en distintos lugares del payload)
    const locationId = extractLocationId(payload);

    if (!locationId) {
      logger.error({ payloadKeys: Object.keys(payload) }, "GHL webhook rejected: missing locationId");
      return NextResponse.json({ error: "Missing locationId" }, { status: 400 });
    }

    const eventType = extractEventType(payload);

    // 3. Ingestar (Persistir para reintentos y auditoría)
    const eventId = await webhookDispatcher.ingest(
      eventType,
      locationId,
      payload,
      req.headers.get("x-ghl-signature") || undefined
    );

    // 4. Disparar procesamiento en background (Fire and forget)
    void webhookDispatcher.dispatch(eventId).catch(err => {
      logger.error({ err, eventId }, "Background webhook dispatch failed");
    });

    logger.info({ locationId, eventType, eventId }, "GHL webhook received and queued");

    return NextResponse.json({ success: true, eventId });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "GHL webhook handler critical error");
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
