import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { GET } from "../src/app/api/cron/scrape-listings/route";
import { FEATURED_CITIES } from "../src/lib/redfin-listings";

test("a complete feed outage fails the cron without clearing inventory or sending email", async (t) => {
  process.env.CRON_SECRET = "test";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:43917";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  const unexpected: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(input);
    if (["/rest/v1/email_link_requests", "/rest/v1/visit_views"].includes(url.pathname)) return Response.json([]);
    if (url.hostname !== "www.redfin.com") unexpected.push(url.pathname);
    return new Response(null, { status: 503 });
  });
  const response = await GET(new NextRequest("http://localhost/api/cron/scrape-listings", {
    headers: { authorization: "Bearer test" },
  }));
  const { success, summary } = await response.json();
  assert.equal(response.status, 502);
  assert.equal(success, false);
  assert.equal(summary.cities_scraped, 0);
  assert.equal(summary.errors, FEATURED_CITIES.length);
  assert.deepEqual(summary.failed_cities, FEATURED_CITIES.map(city => city.name));
  assert.deepEqual(unexpected, []);
});
