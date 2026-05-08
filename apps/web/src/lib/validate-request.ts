/**
 * Validate Request — helper reutilizable para parsear+validar bodies con zod.
 *
 * Uso típico:
 *   export async function POST(req: Request) {
 *     try {
 *       const session = await getAuthedSession();
 *       const body = await parseJsonBody(req, mySchema);
 *       // body ya es de tipo z.infer<typeof mySchema>
 *     } catch (err) {
 *       return handleApiError(err);
 *     }
 *   }
 *
 * Lanza:
 *   - ValidationError(400) si el JSON es inválido o el body no pasa el schema.
 *   - AuthError(401/403) si la sesión es inválida (re-lanzado desde auth-guard).
 *
 * `handleApiError` debajo convierte cualquiera de estos a Response.
 */

import { z, type ZodTypeAny } from "zod";
import { NextResponse } from "next/server";
import { AuthError, handleAuthError } from "./auth-guard";
import { logger } from "./logger";

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly issues?: ReadonlyArray<{ path: string; message: string }>,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

/**
 * Parsea el body del request como JSON y lo valida contra el schema dado.
 * Devuelve el body tipado, o lanza ValidationError.
 */
export async function parseJsonBody<S extends ZodTypeAny>(
  req: Request,
  schema: S,
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ValidationError("Body inválido: no es JSON válido");
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.errors.map((e) => ({
      path: e.path.join(".") || "(root)",
      message: e.message,
    }));
    const summary = issues.map((i) => `${i.path}: ${i.message}`).join("; ");
    throw new ValidationError(`Validación de body falló: ${summary}`, issues);
  }

  return result.data;
}

/**
 * Parsea query string params y los valida contra el schema dado.
 * Util para endpoints GET con filtros.
 */
export function parseQueryParams<S extends ZodTypeAny>(
  url: URL,
  schema: S,
): z.infer<S> {
  const obj: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    obj[key] = value;
  });
  const result = schema.safeParse(obj);
  if (!result.success) {
    const issues = result.error.errors.map((e) => ({
      path: e.path.join(".") || "(root)",
      message: e.message,
    }));
    const summary = issues.map((i) => `${i.path}: ${i.message}`).join("; ");
    throw new ValidationError(`Query params inválidos: ${summary}`, issues);
  }
  return result.data;
}

/**
 * Convierte cualquier error conocido a una Response apropiada.
 * Errores desconocidos → 500 con mensaje genérico (sin filtrar detalles internos).
 */
export function handleApiError(err: unknown, context?: string): Response {
  if (err instanceof ValidationError) {
    return NextResponse.json(
      { error: err.message, issues: err.issues ?? [] },
      { status: err.statusCode },
    );
  }
  if (err instanceof AuthError) {
    return handleAuthError(err);
  }
  // Unknown error: log y devolver 500 genérico
  const message = err instanceof Error ? err.message : String(err);
  logger.error({ err: message, context }, "API error inesperado");
  return NextResponse.json(
    { error: "Error interno del servidor" },
    { status: 500 },
  );
}
