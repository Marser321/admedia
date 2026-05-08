/**
 * Auth Guard — helpers reutilizables para validar autenticación
 * y aislamiento multi-tenant en API routes.
 *
 * Reglas (D-08, D-AUD):
 * - Clientes SIEMPRE ven solo datos de su locationId.
 * - Internos pueden filtrar por locationId o ver todo.
 * - Toda mutación valida que el locationId del payload coincida con la sesión (clientes).
 */

import { auth } from "@/auth";
import { headers } from "next/headers";
import { createInsForgeClient, isInsForgeConfigured } from "@/lib/insforge/client";
import { profilesRepository } from "@/lib/data";

export class AuthError extends Error {
  constructor(
    message: string,
    public statusCode: number = 401,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export interface AuthedSession {
  userId: string;
  role: "internal" | "client";
  locationId: string | null;
  accessToken?: string | null;
}

function getInternalV1Session(): AuthedSession | null {
  if (process.env.AUTH_BACKEND !== "internal") return null;

  if (process.env.VERCEL_ENV === "production" && process.env.ACCESS_PROTECTION !== "vercel") {
    throw new AuthError("ACCESS_PROTECTION=vercel requerido para AUTH_BACKEND=internal en producción", 503);
  }

  return {
    userId: process.env.INTERNAL_USER_ID || "internal-v1",
    role: "internal",
    locationId: process.env.GHL_LOCATION_ID || null,
  };
}

async function getInsForgeBearerToken(): Promise<string | null> {
  const requestHeaders = await headers();
  const authorization = requestHeaders.get("authorization");
  if (!authorization?.toLowerCase().startsWith("bearer ")) return null;
  return authorization.slice("bearer ".length).trim() || null;
}

async function getInsForgeSession(): Promise<AuthedSession | null> {
  if (process.env.AUTH_BACKEND !== "insforge" || !isInsForgeConfigured()) return null;

  const accessToken = await getInsForgeBearerToken();
  if (!accessToken) return null;

  const client = createInsForgeClient(accessToken);
  const { data, error } = await client.auth.getCurrentUser();
  if (error) throw new AuthError(error.message, 401);

  const user = data.user;
  if (!user?.id) return null;

  const profile = await profilesRepository.getByUserId(user.id, accessToken);
  if (!profile) {
    throw new AuthError("Perfil no configurado", 403);
  }

  return {
    userId: user.id,
    role: profile.role || "client",
    locationId: profile.location_id || null,
    accessToken,
  };
}

/**
 * Obtiene la sesión autenticada o lanza AuthError.
 * Usar al inicio de cada API route protegida.
 */
export async function getAuthedSession(): Promise<AuthedSession> {
  const internalSession = getInternalV1Session();
  if (internalSession) return internalSession;

  const insforgeSession = await getInsForgeSession();
  if (insforgeSession) return insforgeSession;

  const session = await auth();
  if (!session?.user) {
    throw new AuthError("No autorizado", 401);
  }

  return {
    userId: session.user.id,
    role: (session.user.role || "client") as "internal" | "client",
    locationId: session.user.locationId || null,
  };
}

/**
 * Determina el locationId efectivo para una query.
 *
 * - Clientes: SIEMPRE su locationId (ignora cualquier parámetro).
 * - Internos: usan el locationId del query param si lo pasan, o null (ver todo).
 */
export function getEffectiveLocationId(
  session: AuthedSession,
  requestedLocationId?: string | null,
): string | null {
  if (session.role === "client") {
    // Clientes siempre filtrados por su locationId
    return session.locationId;
  }
  // Internos: pueden filtrar opcionalmente
  return requestedLocationId || null;
}

/**
 * Valida que una mutación sobre un recurso con locationId sea válida.
 *
 * - Clientes: el locationId del recurso debe coincidir con el de su sesión.
 * - Internos: pueden operar sobre cualquier locationId.
 *
 * @throws AuthError si el cliente intenta operar fuera de su scope.
 */
export function validateLocationOwnership(
  session: AuthedSession,
  resourceLocationId: string | null | undefined,
): void {
  if (session.role === "client" && session.locationId) {
    if (resourceLocationId && resourceLocationId !== session.locationId) {
      throw new AuthError(
        "No tenés permisos para operar sobre esta locación",
        403,
      );
    }
  }
}

/**
 * Helper para manejar AuthError en API routes.
 * Convierte AuthError en una Response con el status code correcto.
 */
export function handleAuthError(error: unknown): Response {
  if (error instanceof AuthError) {
    return Response.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }
  throw error; // Re-throw non-auth errors
}
