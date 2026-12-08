import assert from "node:assert/strict";
import test from "node:test";
import { signSessionToken, verifySessionToken } from "../src/lib/auth";
import { buildClonedFormPayload, slugifyFormTitle } from "../src/lib/form-cloning";
import { INITIAL_FORM_TEMPLATES } from "../src/lib/templates-catalog";
import { extractAgencySubdomainSlug, normalizeHost } from "../src/lib/tenant-resolver";
import {
  assertCanAccessAccount,
  assertCanAccessAgency,
  assertCanAccessForm,
  assertCanAccessFormResponse,
  assertRole,
  assertUserAllowedOnHost,
  buildAccountScopeFilter,
  buildFormScopeFilter,
  getDashboardPathForRole,
  TenantAuthorizationError,
} from "../src/lib/tenant-scope";
import type { SessionPayload } from "../src/types/tenant";

const superAdmin: SessionPayload = {
  userId: "u-super",
  email: "superman@twsforms.com",
  name: "SuperMan",
  role: "SUPER_ADMIN",
  agencyId: null,
  accountId: null,
  impersonatedBy: null,
};

const agencyAdminA: SessionPayload = {
  userId: "u-agency-a",
  email: "admin@abcmarketing.com",
  name: "ABC Admin",
  role: "AGENCY_ADMIN",
  agencyId: "agency-a",
  accountId: null,
  impersonatedBy: null,
};

const customerDrAnand: SessionPayload = {
  userId: "u-anand",
  email: "anand@clinic.com",
  name: "Dr. Anand",
  role: "CUSTOMER_ADMIN",
  agencyId: "agency-a",
  accountId: "acc-anand",
  impersonatedBy: null,
};

const directCustomerVimal: SessionPayload = {
  userId: "u-vimal",
  email: "vimal@consulting.com",
  name: "Vimal",
  role: "CUSTOMER_ADMIN",
  agencyId: null,
  accountId: "acc-vimal",
  impersonatedBy: null,
};

test("host normalization and agency subdomain extraction", () => {
  assert.equal(normalizeHost("ABC.TWSForms.com:443"), "abc.twsforms.com");
  assert.equal(normalizeHost("forms.abcmarketing.com, proxy.internal"), "forms.abcmarketing.com");

  assert.equal(extractAgencySubdomainSlug("abc.twsforms.com", "twsforms.com"), "abc");
  assert.equal(extractAgencySubdomainSlug("abc.localhost", "twsforms.com"), "abc");
  assert.equal(extractAgencySubdomainSlug("app.twsforms.com", "twsforms.com"), null);
  assert.equal(extractAgencySubdomainSlug("forms.twsforms.com", "twsforms.com"), null);
  assert.equal(extractAgencySubdomainSlug("forms.abcmarketing.com", "twsforms.com"), null);
});

test("host-level sign-in boundary enforcement", () => {
  assert.doesNotThrow(() =>
    assertUserAllowedOnHost({ role: "SUPER_ADMIN", agencyId: null }, null)
  );
  assert.doesNotThrow(() =>
    assertUserAllowedOnHost({ role: "CUSTOMER_ADMIN", agencyId: null }, null)
  );

  assert.doesNotThrow(() =>
    assertUserAllowedOnHost({ role: "AGENCY_ADMIN", agencyId: "agency-a" }, "agency-a")
  );
  assert.doesNotThrow(() =>
    assertUserAllowedOnHost({ role: "CUSTOMER_ADMIN", agencyId: "agency-a" }, "agency-a")
  );

  assert.throws(
    () => assertUserAllowedOnHost({ role: "SUPER_ADMIN", agencyId: null }, "agency-a"),
    TenantAuthorizationError
  );
  assert.throws(
    () => assertUserAllowedOnHost({ role: "CUSTOMER_ADMIN", agencyId: null }, "agency-a"),
    TenantAuthorizationError
  );
  assert.throws(
    () => assertUserAllowedOnHost({ role: "CUSTOMER_ADMIN", agencyId: "agency-b" }, "agency-a"),
    TenantAuthorizationError
  );
});

test("strict account, agency, form, and submission tenant isolation", () => {
  assert.deepEqual(buildAccountScopeFilter(superAdmin), {});
  assert.deepEqual(buildAccountScopeFilter(superAdmin, "agency-a"), { agencyId: "agency-a" });
  assert.deepEqual(buildAccountScopeFilter(agencyAdminA), { agencyId: "agency-a" });
  assert.deepEqual(buildAccountScopeFilter(customerDrAnand), { id: "acc-anand" });
  assert.deepEqual(buildAccountScopeFilter(directCustomerVimal), { id: "acc-vimal" });

  assert.throws(
    () => buildAccountScopeFilter(agencyAdminA, "agency-b"),
    TenantAuthorizationError
  );

  // Form query filters
  assert.deepEqual(buildFormScopeFilter(superAdmin), {});
  assert.deepEqual(buildFormScopeFilter(agencyAdminA), { agencyId: "agency-a" });
  assert.deepEqual(buildFormScopeFilter(agencyAdminA, { accountId: "acc-anand" }), {
    agencyId: "agency-a",
    accountId: "acc-anand",
  });
  assert.deepEqual(buildFormScopeFilter(customerDrAnand), { accountId: "acc-anand" });
  assert.throws(
    () => buildFormScopeFilter(agencyAdminA, { agencyId: "agency-b" }),
    TenantAuthorizationError
  );
  assert.throws(
    () => buildFormScopeFilter(customerDrAnand, { accountId: "acc-vimal" }),
    TenantAuthorizationError
  );

  // Account access assertions
  assert.doesNotThrow(() =>
    assertCanAccessAccount(agencyAdminA, { id: "acc-anand", agencyId: "agency-a" })
  );
  assert.throws(
    () => assertCanAccessAccount(agencyAdminA, { id: "acc-vimal", agencyId: null }),
    TenantAuthorizationError
  );

  // Form & response access assertions
  assert.doesNotThrow(() =>
    assertCanAccessForm(agencyAdminA, { accountId: "acc-anand", agencyId: "agency-a" })
  );
  assert.throws(
    () => assertCanAccessForm(agencyAdminA, { accountId: "acc-vimal", agencyId: null }),
    TenantAuthorizationError
  );
  assert.throws(
    () => assertCanAccessForm(customerDrAnand, { accountId: "acc-rahul", agencyId: "agency-a" }),
    TenantAuthorizationError
  );
  assert.throws(
    () =>
      assertCanAccessFormResponse(directCustomerVimal, {
        accountId: "acc-anand",
        agencyId: "agency-a",
      }),
    TenantAuthorizationError
  );
  assert.doesNotThrow(() =>
    assertCanAccessFormResponse(directCustomerVimal, { accountId: "acc-vimal", agencyId: null })
  );

  // Agency access assertions
  assert.doesNotThrow(() => assertCanAccessAgency(superAdmin, "agency-b"));
  assert.doesNotThrow(() => assertCanAccessAgency(agencyAdminA, "agency-a"));
  assert.throws(() => assertCanAccessAgency(agencyAdminA, "agency-b"), TenantAuthorizationError);
  assert.throws(() => assertCanAccessAgency(customerDrAnand, "agency-a"), TenantAuthorizationError);
});

test("10 initial templates catalog and independent deep-clone isolation", () => {
  assert.equal(INITIAL_FORM_TEMPLATES.length, 10);

  const slugs = new Set(INITIAL_FORM_TEMPLATES.map((t) => t.slug));
  assert.equal(slugs.size, 10);

  for (const tpl of INITIAL_FORM_TEMPLATES) {
    assert.ok(tpl.blocks.length >= 5, `Template ${tpl.slug} should have at least 5 blocks`);
  }

  const sourceTemplate = INITIAL_FORM_TEMPLATES[0];
  const snapshotBefore = JSON.stringify(sourceTemplate);

  const cloned = buildClonedFormPayload(
    {
      id: "tpl-1",
      title: sourceTemplate.title,
      description: sourceTemplate.description,
      blocksJson: sourceTemplate.blocks,
      themeJson: sourceTemplate.theme,
      settingsJson: sourceTemplate.settings,
    },
    { title: "My Custom Contact Form!" }
  );

  assert.equal(cloned.title, "My Custom Contact Form!");
  assert.equal(cloned.slug, "my-custom-contact-form");
  assert.equal(slugifyFormTitle("   "), "untitled-form");
  assert.equal(cloned.blocks.length, sourceTemplate.blocks.length);

  // Mutate cloned payload and verify source template remains completely untouched
  cloned.blocks[1].label = "Modified Question Label";
  (cloned.themeJson as { primaryColor: string }).primaryColor = "#000000";

  assert.equal(JSON.stringify(sourceTemplate), snapshotBefore);
});

test("role routing and session JWT roundtrip", async () => {
  assert.equal(getDashboardPathForRole("SUPER_ADMIN"), "/superman");
  assert.equal(getDashboardPathForRole("AGENCY_ADMIN"), "/agency");
  assert.equal(getDashboardPathForRole("CUSTOMER_ADMIN"), "/dashboard");

  assert.throws(() => assertRole(null, ["SUPER_ADMIN"]), TenantAuthorizationError);
  assert.throws(() => assertRole(customerDrAnand, ["AGENCY_ADMIN"]), TenantAuthorizationError);

  const token = await signSessionToken(customerDrAnand);
  const decoded = await verifySessionToken(token);
  assert.deepEqual(decoded, customerDrAnand);

  const tampered = `${token.slice(0, -4)}xxxx`;
  assert.equal(await verifySessionToken(tampered), null);
});
