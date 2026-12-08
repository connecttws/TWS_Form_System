import crypto from "node:crypto";

const DEV_FALLBACK_SECRET = "dev-super-secret-change-in-production-min-32-chars";

function getEncryptionKey(): Buffer {
  const configured =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() || process.env.JWT_SECRET?.trim();

  if (process.env.NODE_ENV === "production") {
    if (!configured || configured.length < 32 || configured === DEV_FALLBACK_SECRET) {
      throw new Error(
        "TOKEN_ENCRYPTION_KEY or JWT_SECRET must be configured with at least 32 characters in production."
      );
    }
  }

  const secret = configured || DEV_FALLBACK_SECRET;
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptSecret(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid encrypted token format");
  }
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64url")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function isEncryptedSecretFormat(value: string): boolean {
  const parts = value.split(".");
  return parts.length === 3 && parts.every((p) => p.length >= 8);
}

export function tryDecryptSecret(value: string): string {
  if (!value) return "";
  if (!isEncryptedSecretFormat(value)) return value;
  try {
    return decryptSecret(value);
  } catch {
    return "";
  }
}

export function generateManageToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(24).toString("hex");
  return { rawToken, tokenHash: hashManageToken(rawToken) };
}

export function hashManageToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}
