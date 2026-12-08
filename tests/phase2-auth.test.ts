import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "../src/lib/auth";
import {
  AGENCY_NAV_ITEMS,
  CUSTOMER_NAV_ITEMS,
  SUPERMAN_NAV_ITEMS,
} from "../src/lib/nav-items";
import { checkRateLimit, clearInMemoryRateLimitsForTest } from "../src/lib/rate-limit";

test("in-memory rate limiter enforces window limits and resets cleanly", async () => {
  clearInMemoryRateLimitsForTest();

  const first = await checkRateLimit("rl:test:ip1", 2, 60);
  const second = await checkRateLimit("rl:test:ip1", 2, 60);
  const third = await checkRateLimit("rl:test:ip1", 2, 60);

  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);
  assert.ok(third.retryAfterSeconds >= 1);

  clearInMemoryRateLimitsForTest();
});

test("password hashing and verification roundtrip works securely", async () => {
  const hash = await hashPassword("ChangeMe123!");
  assert.notEqual(hash, "ChangeMe123!");
  assert.equal(await verifyPassword("ChangeMe123!", hash), true);
  assert.equal(await verifyPassword("WrongPassword!", hash), false);
});

test("navigation items cover all three portal route prefixes", () => {
  assert.ok(SUPERMAN_NAV_ITEMS.every((item) => item.href.startsWith("/superman")));
  assert.ok(AGENCY_NAV_ITEMS.every((item) => item.href.startsWith("/agency")));
  assert.ok(CUSTOMER_NAV_ITEMS.every((item) => item.href.startsWith("/dashboard")));
});
