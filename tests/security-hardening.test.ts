import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { maskSecretValues } from "../src/lib/audit";
import { getJwtSecret } from "../src/lib/auth";
import { builderSettingsSchema, builderThemeSchema } from "../src/lib/builder-validators";
import { encryptSecret, isEncryptedSecretFormat, tryDecryptSecret } from "../src/lib/crypto";
import { createFormIntegrationSchema } from "../src/lib/customer-validators";
import {
  isPrivateOrReservedIp,
  isSafeHttpUrl,
  isSafeWebhookUrl,
} from "../src/lib/security";

test("isSafeHttpUrl and builder schemas block javascript: and data: XSS URLs", () => {
  assert.equal(isSafeHttpUrl("https://example.com/thanks"), true);
  assert.equal(isSafeHttpUrl("http://localhost:3000/thanks"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(document.cookie)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,<script>alert(1)</script>"), false);

  const badRedirect = builderSettingsSchema.safeParse({
    redirectUrl: "javascript:alert(1)",
  });
  assert.equal(badRedirect.success, false);

  const badLogo = builderThemeSchema.safeParse({
    logoUrl: "javascript:alert(1)",
  });
  assert.equal(badLogo.success, false);

  const goodSettings = builderSettingsSchema.safeParse({
    redirectUrl: "https://acme.com/thank-you",
  });
  assert.equal(goodSettings.success, true);
});

test("SSRF guards block private, loopback, and metadata IPs and URLs", () => {
  assert.equal(isPrivateOrReservedIp("127.0.0.1"), true);
  assert.equal(isPrivateOrReservedIp("169.254.169.254"), true);
  assert.equal(isPrivateOrReservedIp("10.0.0.5"), true);
  assert.equal(isPrivateOrReservedIp("172.16.0.1"), true);
  assert.equal(isPrivateOrReservedIp("192.168.1.1"), true);
  assert.equal(isPrivateOrReservedIp("::1"), true);
  assert.equal(isPrivateOrReservedIp("::ffff:127.0.0.1"), true);
  assert.equal(isPrivateOrReservedIp("8.8.8.8"), false);

  assert.equal(isSafeWebhookUrl("http://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isSafeWebhookUrl("http://localhost:3001/hook"), false);
  assert.equal(isSafeWebhookUrl("https://hooks.example.com/forms", { requireHttps: true }), true);
  assert.equal(isSafeWebhookUrl("http://hooks.example.com/forms", { requireHttps: true }), false);

  const ssrfIntegration = createFormIntegrationSchema.safeParse({
    name: "Metadata Probe",
    type: "WEBHOOK",
    configJson: { url: "http://169.254.169.254/latest" },
  });
  assert.equal(ssrfIntegration.success, false);
});

test("integration secret encryption, decryption, and masking roundtrip works", () => {
  const rawKey = "re_live_secret_1234567890";
  const encrypted = encryptSecret(rawKey);
  assert.notEqual(encrypted, rawKey);
  assert.equal(isEncryptedSecretFormat(encrypted), true);
  assert.equal(tryDecryptSecret(encrypted), rawKey);

  const masked = maskSecretValues({ apiKey: encrypted });
  assert.equal(masked.apiKey, "••••••••7890");
});

test("getJwtSecret rejects missing or dev fallback secret in production", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;
  const mutableEnv = process.env as Record<string, string | undefined>;
  try {
    mutableEnv.NODE_ENV = "production";
    mutableEnv.JWT_SECRET = "dev-super-secret-change-in-production-min-32-chars";
    assert.throws(() => getJwtSecret());

    mutableEnv.JWT_SECRET = "short";
    assert.throws(() => getJwtSecret());

    mutableEnv.JWT_SECRET = "prod-strong-secret-at-least-32-chars-long-999";
    assert.doesNotThrow(() => getJwtSecret());
  } finally {
    mutableEnv.NODE_ENV = prevEnv;
    mutableEnv.JWT_SECRET = prevSecret;
  }
});

test("public upload route blocks SVG extensions", () => {
  const uploadSource = readFileSync(
    path.join(process.cwd(), "src", "app", "api", "public", "uploads", "route.ts"),
    "utf8"
  );
  assert.equal(uploadSource.includes('".svg"'), false);
  assert.ok(uploadSource.includes('"image/svg+xml"'));
});
