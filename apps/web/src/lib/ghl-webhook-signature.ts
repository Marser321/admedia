import {
  createVerify,
  verify as verifySignature,
} from "node:crypto";

const GHL_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAi2HR1srL4o18O8BRa7gVJY7G7bupbN3H9AwJrHCDiOg=
-----END PUBLIC KEY-----`;

const LEGACY_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEAokvo/r9tVgcfZ5DysOSC
Frm602qYV0MaAiNnX9O8KxMbiyRKWeL9JpCpVpt4XHIcBOK4u3cLSqJGOLaPuXw6
dO0t6Q/ZVdAV5Phz+ZtzPL16iCGeK9po6D6JHBpbi989mmzMryUnQJezlYJ3DVfB
csedpinheNnyYeFXolrJvcsjDtfAeRx5ByHQmTnSdFUzuAnC9/GepgLT9SM4nCpv
uxmZMxrJt5Rw+VUaQ9B8JSvbMPpez4peKaJPZHBbU3OdeCVx5klVXXZQGNHOs8gF
3kvoV5rTnXV0IknLBXlcKKAQLZcY/Q9rG6Ifi9c+5vqlvHPCUJFT5XUGG5RKgOKU
J062fRtN+rLYZUV+BjafxQauvC8wSWeYja63VSUruvmNj8xkx2zE/Juc+yjLjTXp
IocmaiFeAO6fUtNjDeFVkhf5LNb59vECyrHD2SQIrhgXpO4Q3dVNA5rw576PwTzN
h/AMfHKIjE4xQA1SZuYJmNnmVZLIZBlQAF9Ntd03rfadZ+yDiOXCCs9FkHibELhC
HULgCsnuDJHcrGNd5/Ddm5hxGQ0ASitgHeMZ0kcIOwKDOzOU53lDza6/Y09T7sYJ
PQe7z0cvj7aE4B+Ax1ZoZGPzpJlZtGXCsu9aTEGEnKzmsFqwcSsnw3JB31IGKAyk
T1hhTiaCeIY/OwwwNUY2yvcCAwEAAQ==
-----END PUBLIC KEY-----`;

export type WebhookVerificationResult = {
  ok: boolean;
  reason?: string;
};

function verifyGhlSignature(payload: string, signature: string): WebhookVerificationResult {
  try {
    const publicKey = process.env.GHL_WEBHOOK_ED25519_PUBLIC_KEY || GHL_PUBLIC_KEY;
    const ok = verifySignature(
      null,
      Buffer.from(payload, "utf8"),
      publicKey,
      Buffer.from(signature, "base64"),
    );
    return ok ? { ok: true } : { ok: false, reason: "verify failed" };
  } catch (error: unknown) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

function verifyLegacySignature(payload: string, signature: string): WebhookVerificationResult {
  try {
    const verifier = createVerify("SHA256");
    verifier.update(payload);
    const publicKey = process.env.GHL_WEBHOOK_RSA_PUBLIC_KEY || LEGACY_PUBLIC_KEY;
    const ok = verifier.verify(publicKey, signature, "base64");
    return ok ? { ok: true } : { ok: false, reason: "verify failed" };
  } catch (error: unknown) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

export function verifyGhlWebhookSignature(
  payload: string,
  headers: Headers,
): WebhookVerificationResult {
  const ghlSignature = headers.get("x-ghl-signature");
  if (ghlSignature && ghlSignature !== "N/A") {
    return verifyGhlSignature(payload, ghlSignature);
  }

  const legacySignature = headers.get("x-wh-signature");
  if (legacySignature && legacySignature !== "N/A") {
    return verifyLegacySignature(payload, legacySignature);
  }

  return { ok: false, reason: "no signature" };
}
