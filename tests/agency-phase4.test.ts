import assert from "node:assert/strict";
import test from "node:test";
import {
  createAgencyCustomerPlanSchema,
  createAgencyCustomerSchema,
  updateAgencyBrandingSchema,
  updateAgencyDomainSchema,
  validateCustomerCapAgainstCommercialRules,
  validateCustomerPriceAgainstCommercialRules,
} from "../src/lib/agency-validators";

test("validateCustomerPriceAgainstCommercialRules enforces TWS minimum price floor", () => {
  assert.deepEqual(
    validateCustomerPriceAgainstCommercialRules(99900, { minCustomerMonthlyPriceCents: 49900 }),
    { ok: true }
  );

  const belowFloor = validateCustomerPriceAgainstCommercialRules(29900, {
    minCustomerMonthlyPriceCents: 49900,
  });
  assert.equal(belowFloor.ok, false);
});

test("validateCustomerCapAgainstCommercialRules enforces tighter of rule cap and plan cap", () => {
  assert.deepEqual(
    validateCustomerCapAgainstCommercialRules(4, { maxCustomers: 10 }, { maxCustomers: 5 }),
    { ok: true }
  );

  const capped = validateCustomerCapAgainstCommercialRules(
    5,
    { maxCustomers: 10 },
    { maxCustomers: 5 }
  );
  assert.equal(capped.ok, false);
});

test("updateAgencyBrandingSchema and updateAgencyDomainSchema validate branding and hostnames", () => {
  const brandOk = updateAgencyBrandingSchema.safeParse({
    brandName: "ABC Forms Cloud",
    primaryColor: "#7C3AED",
    accentColor: "#1E1B4B",
    supportEmail: "support@abcmarketing.com",
    emailSenderName: "ABC Forms",
    logoUrl: "https://cdn.abcmarketing.com/logo.png",
  });
  assert.equal(brandOk.success, true);

  const badColor = updateAgencyBrandingSchema.safeParse({
    brandName: "ABC Forms",
    primaryColor: "purple",
    accentColor: "#1E1B4B",
    supportEmail: "support@abcmarketing.com",
    emailSenderName: "ABC Forms",
  });
  assert.equal(badColor.success, false);

  assert.equal(
    updateAgencyDomainSchema.safeParse({ customDomain: "forms.abcmarketing.com" }).success,
    true
  );
  assert.equal(
    updateAgencyDomainSchema.safeParse({ customDomain: "not a valid domain" }).success,
    false
  );
});

test("createAgencyCustomerPlanSchema and createAgencyCustomerSchema accept valid Forms payloads", () => {
  const planOk = createAgencyCustomerPlanSchema.safeParse({
    name: "Client Pro",
    slug: "client-pro",
    priceMonthlyCents: 149900,
    limitsJson: { maxForms: 25, maxSubmissionsPerMonth: 5000, maxFileUploadMb: 20 },
  });
  assert.equal(planOk.success, true);

  const custOk = createAgencyCustomerSchema.safeParse({
    name: "Smile Dental",
    slug: "smile-dental",
    ownerName: "Dr. Kavita",
    ownerEmail: "kavita@smiledental.in",
    password: "ChangeMe123!",
  });
  assert.equal(custOk.success, true);
});
