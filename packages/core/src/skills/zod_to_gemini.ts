/**
 * Convierte un schema zod a una FunctionDeclaration compatible con Gemini.
 *
 * Gemini espera tipos en MAYÚSCULAS (STRING, NUMBER, OBJECT, ARRAY, BOOLEAN, INTEGER)
 * y NO soporta uniones complejas, oneOf, ni `null` como tipo. Por eso el converter
 * cubre solo el subconjunto de zod que usamos en skills GHL.
 *
 * Tipos soportados:
 *   - ZodString → STRING
 *   - ZodNumber → NUMBER (o INTEGER si tiene .int())
 *   - ZodBoolean → BOOLEAN
 *   - ZodEnum / ZodNativeEnum / ZodLiteral(string) → STRING con `enum`
 *   - ZodArray → ARRAY con `items`
 *   - ZodObject → OBJECT con `properties` y `required`
 *   - ZodOptional / ZodNullable / ZodDefault → unwrap (recursivo)
 *   - ZodEffects (transform/refine) → unwrap al schema interno
 *
 * Si encuentra un tipo no soportado, lanza un error explícito (no genera output mudo).
 */

import { z, type ZodTypeAny } from "zod";

export type GeminiSchemaType = "STRING" | "NUMBER" | "INTEGER" | "BOOLEAN" | "OBJECT" | "ARRAY";

export interface GeminiSchema {
  type: GeminiSchemaType;
  description?: string;
  enum?: readonly string[];
  properties?: Record<string, GeminiSchema>;
  required?: string[];
  items?: GeminiSchema;
}

export interface GeminiFunctionDeclaration {
  name: string;
  description: string;
  parameters?: GeminiSchema;
}

/**
 * Convierte un schema zod arbitrario a GeminiSchema.
 * Ejecuta unwrap recursivo de ZodOptional/Nullable/Default/Effects.
 */
export function zodToGeminiSchema(schema: ZodTypeAny): GeminiSchema {
  const unwrapped = unwrap(schema);
  const def = unwrapped._def;
  const description = (schema._def as any).description as string | undefined;

  switch (def.typeName) {
    case "ZodString":
      return withDesc({ type: "STRING" }, description);

    case "ZodNumber": {
      const checks = (def as any).checks as Array<{ kind: string }> | undefined;
      const isInt = checks?.some((c) => c.kind === "int");
      return withDesc({ type: isInt ? "INTEGER" : "NUMBER" }, description);
    }

    case "ZodBoolean":
      return withDesc({ type: "BOOLEAN" }, description);

    case "ZodEnum":
      return withDesc({ type: "STRING", enum: (def as any).values as readonly string[] }, description);

    case "ZodNativeEnum": {
      const values = Object.values((def as any).values).filter((v) => typeof v === "string") as string[];
      return withDesc({ type: "STRING", enum: values }, description);
    }

    case "ZodLiteral": {
      const lit = (def as any).value;
      if (typeof lit !== "string") {
        throw new Error(`zod_to_gemini: ZodLiteral solo soporta strings. Recibido: ${typeof lit}`);
      }
      return withDesc({ type: "STRING", enum: [lit] }, description);
    }

    case "ZodArray": {
      const inner = (def as any).type as ZodTypeAny;
      return withDesc({ type: "ARRAY", items: zodToGeminiSchema(inner) }, description);
    }

    case "ZodObject": {
      const shape = (def as any).shape() as Record<string, ZodTypeAny>;
      const properties: Record<string, GeminiSchema> = {};
      const required: string[] = [];

      for (const [key, value] of Object.entries(shape)) {
        properties[key] = zodToGeminiSchema(value);
        if (!isOptionalLike(value)) {
          required.push(key);
        }
      }

      const out: GeminiSchema = { type: "OBJECT", properties };
      if (required.length > 0) out.required = required;
      return withDesc(out, description);
    }

    /**
     * ZodUnion — Gemini no soporta oneOf/anyOf.
     * Estrategia: usar el primer tipo del union como representativo.
     * Ej: z.union([z.string(), z.number()]) → STRING
     *     z.union([z.string(), z.array(z.string())]) → STRING
     */
    case "ZodUnion": {
      const options = (def as any).options as ZodTypeAny[];
      if (options && options.length > 0) {
        // Pick the first concrete option (prefer string for flexibility)
        return zodToGeminiSchema(options[0]);
      }
      return withDesc({ type: "STRING" }, description);
    }

    case "ZodDiscriminatedUnion": {
      // Similar to ZodUnion — pick first option
      const duOptions = (def as any).options as ZodTypeAny[];
      if (duOptions && duOptions.length > 0) {
        return zodToGeminiSchema(duOptions[0]);
      }
      return withDesc({ type: "STRING" }, description);
    }

    /**
     * ZodRecord — mapeado como OBJECT abierto (sin properties fijos).
     * Gemini no tiene "additionalProperties", pero un OBJECT vacío es válido.
     */
    case "ZodRecord":
      return withDesc({ type: "OBJECT" }, description);

    default:
      throw new Error(
        `zod_to_gemini: tipo no soportado '${def.typeName}'. ` +
          `Si necesitás soportarlo, agregalo en zod_to_gemini.ts y un test que lo cubra.`,
      );
  }
}

/**
 * Construye la FunctionDeclaration completa a partir de metadatos + schema zod.
 */
export function buildFunctionDeclaration(args: {
  name: string;
  description: string;
  inputSchema: ZodTypeAny;
}): GeminiFunctionDeclaration {
  const params = zodToGeminiSchema(args.inputSchema);
  // Gemini permite omitir parameters si no hay propiedades
  const hasProps =
    params.type === "OBJECT" && params.properties && Object.keys(params.properties).length > 0;
  return {
    name: args.name,
    description: args.description,
    ...(hasProps ? { parameters: params } : {}),
  };
}

// ─── helpers ────────────────────────────────────────────────

function unwrap(schema: ZodTypeAny): ZodTypeAny {
  let current: ZodTypeAny = schema;
  // Unwrap ZodOptional, ZodNullable, ZodDefault, ZodEffects (transform/refine)
  while (true) {
    const tn = (current._def as any).typeName;
    if (tn === "ZodOptional" || tn === "ZodNullable" || tn === "ZodDefault") {
      current = (current._def as any).innerType as ZodTypeAny;
    } else if (tn === "ZodEffects") {
      current = (current._def as any).schema as ZodTypeAny;
    } else {
      break;
    }
  }
  return current;
}

function isOptionalLike(schema: ZodTypeAny): boolean {
  const tn = (schema._def as any).typeName;
  return tn === "ZodOptional" || tn === "ZodDefault";
}

function withDesc(schema: GeminiSchema, description?: string): GeminiSchema {
  return description ? { ...schema, description } : schema;
}

// re-export z para que el template y las skills puedan importarlo desde acá
export { z };
