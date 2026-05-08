import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  scryptSync,
} from "node:crypto";
import { logger } from "./logger";

/**
 * Utilidades de Criptografía (Phase 23).
 * Implementa AES-256-GCM para encriptación de secretos en reposo.
 */

const ALGO = "aes-256-gcm";
const KEY_LEN = 32;
const IV_LEN = 12;
const SALT_LEN = 16;

function deriveKey(password: string, salt: Buffer): Buffer {
  return scryptSync(password, salt, KEY_LEN);
}

/**
 * Encripta un texto plano usando una llave maestra.
 * Formato de salida: base64(salt):base64(iv):base64(tag):base64(ciphertext)
 */
export function encryptSecret(plaintext: string): string {
  const masterKey = process.env.SECRETS_ENCRYPTION_KEY;
  if (!masterKey || masterKey.length < 16) {
    throw new Error("SECRETS_ENCRYPTION_KEY no configurado o es demasiado corto (mínimo 16 caracteres).");
  }

  const salt = randomBytes(SALT_LEN);
  const iv = randomBytes(IV_LEN);
  const key = deriveKey(masterKey, salt);
  
  const cipher = createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  // Retornamos todas las piezas necesarias para desencriptar
  return [salt, iv, tag, encrypted].map((b) => b.toString("base64")).join(":");
}

/**
 * Desencripta un payload generado por encryptSecret.
 */
export function decryptSecret(payload: string): string {
  const masterKey = process.env.SECRETS_ENCRYPTION_KEY;
  if (!masterKey) {
    throw new Error("SECRETS_ENCRYPTION_KEY no configurado.");
  }

  const parts = payload.split(":");
  if (parts.length !== 4) {
    // Si no tiene el formato, asumimos que es plain text (para compatibilidad durante migración)
    return payload;
  }

  try {
    const [salt, iv, tag, ciphertext] = parts.map((p) => Buffer.from(p, "base64"));
    const key = deriveKey(masterKey, salt);
    
    const decipher = createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch (err) {
    logger.error({ err: err instanceof Error ? err.message : String(err) }, "[Crypto] Error al desencriptar");
    throw new Error("Fallo al desencriptar el secreto. La llave puede ser incorrecta.");
  }
}
