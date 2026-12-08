import assert from "node:assert/strict";
import test from "node:test";
import { extractAgencySubdomainSlug, normalizeHost } from "../src/lib/tenant-resolver";
import {
  assertCanAccessAccount,
  assertCanAccessAgency,
  assertRole,
  assertUserAllowedOnHost,
  buildAccountScopeFilter,
  getDashboardPathForRole,
  TenantAuthorizationError,
} from "../src/lib/tenant-scope";
import type { SessionPayload } from "../src/types/tenant";

test("normalizeHost strips ports, lowercases, and uses first forwarded host", () => {
  assert.equal(normalizeHost("ABC.TWSForms.com:3006"), "abc.twsforms.com");
  assert.equal(normalizeHost("agency.example.com, proxy.internal"), "agency.example.com");
  assert.equal(normalizeHost(null), "localhost");
});

test("extractAgencySubdomainSlug resolves agency subdomains and ignores reserved hosts", () => {
  assert.equal(extractAgencySubdomainSlug("acme.twsforms.com", "twsforms.com"), "acme");
  assert.equal(extractAgencySubdomainSlug("acme.localhost", "twsforms.com"), "acme");
  assert.equal(extractAgencySubdomainSlug("app.twsforms.com", "twsforms.com"), null);
  assert.equal(extractAgencySubdomainSlug("forms.twsforms.com", "twsforms.com"), null);
  assert.equal(extractAgencySubdomainSlug("twsforms.com", "twsforms.com"), null);
  assert.equal(extractAgencySubdomainSlug("localhost", "twsforms.com"), null);
});

test("getDashboardPathForRole maps all three portals accurately", () => {
  assert.equal(getDashboardPathForRole("SUPER_ADMIN"), "/superman");
  assert.equal(getDashboardPathForRole("AGENCY_ADMIN"), "/agency");
  assert.equal(getDashboardPathForRole("AGENCY_STAFF"), "/agency");
  assert.equal(getDashboardPathForRole("CUSTOMER_ADMIN"), "/dashboard");
  assert.equal(getDashboardPathForRole("CUSTOMER_STAFF"), "/dashboard");
});

test("assertRole enforces role access and rejects missing sessions", () => {
  assert.throws(() => assertRole(null, ["SUPER_ADMIN"]), TenantAuthorizationError);

  const agencySession: SessionPayload = {
    userId: "u1",
    email: "admin@agency.test",
    name: "Agency Admin",
    role: "AGENCY_ADMIN",
    agencyId: "agency-1",
    accountId: null,
    impersonatedBy: null,
  };

  assert.equal(assertRole(agencySession, ["AGENCY_ADMIN"]).userId, "u1");
  assert.throws(() => assertRole(agencySession, ["SUPER_ADMIN"]), TenantAuthorizationError);
});

test("assertUserAllowedOnHost enforces portal boundaries on white-label hosts", () => {
  assert.doesNotThrow(() =>
    assertUserAllowedOnHost({ role: "SUPER_ADMIN", agencyId: null }, null)
  );
  assert.throws(
    () => assertUserAllowedOnHost({ role: "SUPER_ADMIN", agencyId: null }, "agency-1"),
    TenantAuthorizationError
  );
  assert.throws(
    () => assertUserAllowedOnHost({ role: "CUSTOMER_ADMIN", agencyId: "agency-2" }, "agency-1"),
    TenantAuthorizationError
  );
  assert.doesNotThrow(() =>
    assertUserAllowedOnHost({ role: "CUSTOMER_ADMIN", agencyId: "agency-1" }, "agency-1")
  );
});

test("buildAccountScopeFilter and access assertions isolate agency and customer tenants", () => {
  const agencySession: SessionPayload = {
    userId: "u1",
    email: "a@agency1.test",
    name: "Agency One",
    role: "AGENCY_ADMIN",
    agencyId: "agency-1",
    accountId: null,
    impersonatedBy: null,
  };

  assert.deepEqual(buildAccountScopeFilter(agencySession), { agencyId: "agency-1" });
  assert.throws(() => buildAccountScopeFilter(agencySession, "agency-2"), TenantAuthorizationError);
  assert.doesNotThrow(() =>
    assertCanAccessAccount(agencySession, { id: "acc-1", agencyId: "agency-1" })
  );
  assert.throws(
    () => assertCanAccessAccount(agencySession, { id: "acc-2", agencyId: "agency-2" }),
    TenantAuthorizationError
  );
  assert.throws(() => assertCanAccessAgency(agencySession, "agency-2"), TenantAuthorizationError);

  const customerSession: SessionPayload = {
    userId: "u2",
    email: "c@cust.test",
    name: "Customer",
    role: "CUSTOMER_ADMIN",
    agencyId: null,
    accountId: "acc-9",
    impersonatedBy: null,
  };
  assert.deepEqual(buildAccountScopeFilter(customerSession), { id: "acc-9" });
  assert.throws(
    () => assertCanAccessAccount(customerSession, { id: "acc-10", agencyId: null }),
    TenantAuthorizationError
  );
});
