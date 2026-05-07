import { describe, it, expect, beforeAll } from "vitest";
import { encryptSecret, decryptSecret } from "../crypto.js";

describe("Crypto: AES-256-GCM", () => {
  beforeAll(() => {
    process.env.SECRETS_ENCRYPTION_KEY = "test-encryption-key-must-be-long-enough";
  });

  it("should encrypt and decrypt a string correctly", () => {
    const original = "secret-token-123";
    const encrypted = encryptSecret(original);
    
    expect(encrypted).not.toBe(original);
    expect(encrypted.split(":").length).toBe(4);
    
    const decrypted = decryptSecret(encrypted);
    expect(decrypted).toBe(original);
  });

  it("should produce different output for the same input (salt/iv randomness)", () => {
    const original = "constant-string";
    const enc1 = encryptSecret(original);
    const enc2 = encryptSecret(original);
    
    expect(enc1).not.toBe(enc2);
    expect(decryptSecret(enc1)).toBe(original);
    expect(decryptSecret(enc2)).toBe(original);
  });

  it("should throw error if encryption key is missing", () => {
    const originalKey = process.env.SECRETS_ENCRYPTION_KEY;
    delete process.env.SECRETS_ENCRYPTION_KEY;
    
    expect(() => encryptSecret("test")).toThrow();
    
    process.env.SECRETS_ENCRYPTION_KEY = originalKey;
  });

  it("should handle plain text gracefully during migration if format doesn't match", () => {
    const plain = "already-plain-token";
    expect(decryptSecret(plain)).toBe(plain);
  });
});
