import assert from "node:assert/strict";
import test from "node:test";
import {
  createAgencySchema,
  createDirectUserSchema,
  createPlanSchema,
  createTemplateSchema,
  updateIntegrationSchema,
  updateTemplateSchema,
  validateAgencyPlanEntitlement,
} from "../src/lib/superman-validators";

test("validateAgencyPlanEntitlement enforces FULL white-label plan eligibility", () => {
  assert.deepEqual(
    validateAgencyPlanEntitlement("FULL", { allowsFullWhitelabel: true }),
    { ok: true }
  );
  assert.deepEqual(
    validateAgencyPlanEntitlement("POWERED_BY_TWS", { allowsFullWhitelabel: false }),
    { ok: true }
  );
  const rejected = validateAgencyPlanEntitlement("FULL", { allowsFullWhitelabel: false });
  assert.equal(rejected.ok, false);
});

test("createAgencySchema validates slugs, emails, and optional branding", () => {
  const valid = createAgencySchema.safeParse({
    name: "Nova Agency",
    slug: "nova-agency",
    whitelabelMode: "FULL",
    adminName: "Nova Admin",
    adminEmail: "admin@nova.io",
    adminPassword: "StrongPassword123",
    branding: { primaryColor: "#4F46E5" },
  });
  assert.equal(valid.success, true);

  const invalidSlug = createAgencySchema.safeParse({
    name: "Nova Agency",
    slug: "Invalid Slug!",
    adminName: "Nova Admin",
    adminEmail: "admin@nova.io",
    adminPassword: "StrongPassword123",
  });
  assert.equal(invalidSlug.success, false);
});

test("createDirectUserSchema and createPlanSchema enforce clean bounds", () => {
  const directOk = createDirectUserSchema.safeParse({
    name: "Studio K",
    slug: "studio-k",
    ownerName: "Karan",
    ownerEmail: "karan@studiok.in",
    password: "ChangeMe123!",
  });
  assert.equal(directOk.success, true);

  const planOk = createPlanSchema.safeParse({
    name: "Direct Pro",
    slug: "direct-pro",
    scope: "PLATFORM_DIRECT",
    priceMonthlyCents: 199900,
    limitsJson: { maxForms: 30, maxSubmissionsPerMonth: 10000, maxFileUploadMb: 25 },
  });
  assert.equal(planOk.success, true);

  const badScope = createPlanSchema.safeParse({
    name: "Invalid Scope",
    slug: "invalid-scope",
    scope: "AGENCY_CUSTOMER",
    priceMonthlyCents: 50000,
  });
  assert.equal(badScope.success, false);
});

test("createTemplateSchema and updateTemplateSchema validate master template blocks", () => {
  const tplOk = createTemplateSchema.safeParse({
    title: "Podcast Guest Intake",
    slug: "podcast-guest-intake",
    category: "Media",
    useCase: "Podcasters",
    description: "Collect guest bio and episode topics.",
    blocksJson: [
      { pageIndex: 0, sortOrder: 0, type: "HEADING", label: "Guest Intake", required: false },
      { pageIndex: 0, sortOrder: 1, type: "EMAIL", label: "Guest Email", required: true },
    ],
  });
  assert.equal(tplOk.success, true);

  const tplEmptyBlocks = createTemplateSchema.safeParse({
    title: "Empty Template",
    slug: "empty-tpl",
    category: "General",
    useCase: "General",
    description: "No blocks provided",
    blocksJson: [],
  });
  assert.equal(tplEmptyBlocks.success, false);

  const patchOk = updateTemplateSchema.safeParse({ isActive: false, sortOrder: 12 });
  assert.equal(patchOk.success, true);
});

test("updateIntegrationSchema accepts Forms-specific providers", () => {
  const s3Ok = updateIntegrationSchema.safeParse({
    provider: "FILE_STORAGE_S3",
    isEnabled: true,
    configJson: { driver: "S3", bucket: "tws-forms-prod" },
    secrets: { accessKeyId: "AKIA123" },
  });
  assert.equal(s3Ok.success, true);
});
