import assert from "node:assert/strict";
import test from "node:test";
import { hasRedisConfigured, prefixRedisKey } from "../src/lib/redis";

test("prefixRedisKey namespaces keys under tws_forms: to isolate from sibling TWS products", () => {
  assert.equal(prefixRedisKey("tenant:host:localhost"), "tws_forms:tenant:host:localhost");
  assert.equal(prefixRedisKey("tws_forms:rl:login"), "tws_forms:rl:login");
});

test("hasRedisConfigured detects upstash vs ioredis vs memory fallback", () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
  const prevRedis = process.env.REDIS_URL;

  try {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.REDIS_URL;
    assert.equal(hasRedisConfigured(), null);

    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token123";
    assert.equal(hasRedisConfigured(), "upstash");

    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.REDIS_URL = "redis://localhost:6379";
    assert.equal(hasRedisConfigured(), "ioredis");
  } finally {
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
    if (prevRedis === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = prevRedis;
  }
});
