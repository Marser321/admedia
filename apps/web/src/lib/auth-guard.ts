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
}

/**
 * Obtiene la sesión autenticada o lanza AuthError.
 * Usar al inicio de cada API route protegida.
 */
export async function getAuthedSession(): Promise<AuthedSession> {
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
