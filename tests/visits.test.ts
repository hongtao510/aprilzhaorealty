import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST } from "../src/app/api/visits/route";
import { activeDelta, duration, sourceName, trackable, visitRegion } from "../src/lib/visits";

test("only approved page paths, never auth links, admin, queries or search input", () => {
  for (const path of ["/", "/zh", "/listings/12", "/zh/portal/similar", "/zh/dream-home"]) assert.ok(trackable(path));
  for (const path of ["/admin", "/login", "/signup/confirm", "/listings/1?a=b", "/portal/messages", "/contact#form", null])
    assert.equal(trackable(path), false);
});

test("visitor attribution keeps only referral domains, known channels and approximate place", () => {
  assert.equal(sourceName("www.google.com", null, "example.com"), "google.com");
  assert.equal(sourceName("example.com", "wechat", "example.com"), "wechat");
  assert.equal(sourceName("example.com", "personal@example.com", "example.com"), "Direct / unknown");
  assert.equal(sourceName("example.com/foo", "", "example.com"), "Direct / unknown");
  const headers = new Headers({ "x-vercel-ip-city": "San%20Mateo", "x-vercel-ip-country-region": "CA", "x-vercel-ip-country": "US" });
  assert.equal(visitRegion(headers), "San Mateo, CA, US");
  headers.set("x-vercel-ip-city", "%");
  assert.equal(visitRegion(headers), "CA, US");
});

test("idle time stops accruing one minute past the last input", () => {
  assert.equal(activeDelta(5000, 95000, 1000), 56000);
  assert.equal(activeDelta(95000, 100000, 1000), 0);
  assert.equal(activeDelta(100000, 101000, 100000), 1000);
  assert.equal(duration(83002), "1m 23s");
});

test("visitor log skips privacy signals and rejects foreign or malformed events before database access", async () => {
  const send = (headers: Record<string,string>) => POST(new NextRequest("https://example.com/api/visits", {
    method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...headers }, body: "{}",
  }));
  assert.equal((await send({ "sec-gpc": "1" })).status, 204);
  assert.equal((await send({ dnt: "1" })).status, 204);
  assert.equal((await send({ "sec-fetch-site": "cross-site" })).status, 400);
  assert.equal((await send({})).status, 400);
});
