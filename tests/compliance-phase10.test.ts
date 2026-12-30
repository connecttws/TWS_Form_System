import assert from "node:assert/strict";
import test from "node:test";
import { builderSettingsSchema } from "../src/lib/builder-validators";
import {
  abuseReportSchema,
  getLegalEntityContext,
  registerComplianceSchema,
} from "../src/lib/legal";
import type { ResolvedTenantContext } from "../src/types/tenant";

test("getLegalEntityContext handles platform and white-label agency branding cleanly", () => {
  const platformTenant: ResolvedTenantContext = {
    scopeType: "PLATFORM",
    agencyId: null,
    agencySlug: null,
    whitelabelMode: "POWERED_BY_TWS",
    resolvedHost: "forms.tws.com",
    branding: {
      brandName: "TWS Forms",
      logoUrl: null,
      faviconUrl: null,
      primaryColor: "#4F46E5",
      accentColor: "#0F172A",
      supportEmail: "support@twsforms.com",
      emailSenderName: "TWS Forms",
    },
  };

  const platformEntity = getLegalEntityContext(platformTenant);
  assert.equal(platformEntity.brandName, "TWS Forms");
  assert.equal(platformEntity.isFullWhitelabel, false);
  assert.equal(platformEntity.legalEmail, "support@twsforms.com");

  const fullWhitelabelTenant: ResolvedTenantContext = {
    scopeType: "AGENCY",
    agencyId: "ag-1",
    agencySlug: "acme-digital",
    whitelabelMode: "FULL",
    resolvedHost: "forms.acmedigital.com",
    branding: {
      brandName: "Acme Digital Forms",
      logoUrl: null,
      faviconUrl: null,
      primaryColor: "#0EA5E9",
      accentColor: "#0F172A",
      supportEmail: "privacy@acmedigital.com",
      emailSenderName: "Acme Digital",
    },
  };

  const agencyEntity = getLegalEntityContext(fullWhitelabelTenant);
  assert.equal(agencyEntity.brandName, "Acme Digital Forms");
  assert.equal(agencyEntity.companyLegalName, "Acme Digital Forms");
  assert.equal(agencyEntity.platformBrand, "Acme Digital Forms");
  assert.equal(agencyEntity.isFullWhitelabel, true);
  assert.equal(agencyEntity.legalEmail, "privacy@acmedigital.com");
});

test("registerComplianceSchema enforces explicit Terms & Privacy acceptance", () => {
  const rejected = registerComplianceSchema.safeParse({
    name: "Priya Sharma",
    workspaceName: "Acme Consulting",
    email: "priya@acme.com",
    password: "StrongPassword123",
    acceptTerms: false,
  });
  assert.equal(rejected.success, false);

  const accepted = registerComplianceSchema.safeParse({
    name: "Priya Sharma",
    workspaceName: "Acme Consulting",
    email: "priya@acme.com",
    password: "StrongPassword123",
    acceptTerms: true,
  });
  assert.equal(accepted.success, true);
});

test("builderSettingsSchema validates compliance toggles and rejects XSS privacyPolicyUrl", () => {
  const valid = builderSettingsSchema.safeParse({
    showConsentCheckbox: true,
    consentText: "I agree to process my inquiry.",
    privacyPolicyUrl: "https://acme.com/privacy",
    showReportAbuse: true,
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.showConsentCheckbox, true);
    assert.equal(valid.data.showReportAbuse, true);
  }

  const badUrl = builderSettingsSchema.safeParse({
    showConsentCheckbox: true,
    privacyPolicyUrl: "javascript:alert(1)",
  });
  assert.equal(badUrl.success, false);
});

test("abuseReportSchema validates phishing and spam reports with detail length bounds", () => {
  const tooShort = abuseReportSchema.safeParse({
    reason: "phishing",
    details: "bad",
  });
  assert.equal(tooShort.success, false);

  const validReport = abuseReportSchema.safeParse({
    accountSlug: "bad-actor",
    formSlug: "login-check",
    reason: "phishing",
    details: "This form asks visitors to enter their banking OTP and netbanking password.",
    reporterEmail: "security@example.com",
  });
  assert.equal(validReport.success, true);
});
