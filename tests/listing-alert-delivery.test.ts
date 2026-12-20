import { test } from "node:test";
import assert from "node:assert/strict";
import { createAdminClient } from "../src/lib/supabase/admin";
import { sendSubscriberDigests } from "../src/lib/listing-alert-delivery";

test("retry keeps only failed recipients and rechecks subscription status", async (t) => {
  process.env.RESEND_API_KEY = "test";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:43917";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  const queue = new Map(Array.from({ length: 502 }, (_, index) => {
    const id = index + 1;
    const subscriber = {
      id, email: `test${id}@example.com`, newsletter_cities: [id === 501 ? "San Mateo" : "Belmont"],
      newsletter_locale: id % 2 ? "zh" : "en", newsletter_approved: true, newsletter_paused: false,
      filter_property_types: [], filter_price_ranges: id === 502 ? ["0-1m"] : [], filter_sqft_ranges: [],
      unsubscribe_token: "test",
    };
    const listing = { city: "Belmont", price: 1000000, address: "Example", status: "active", redfin_url: "https://example.com" };
    const items = [{ queue_id: id, queued_at: new Date().toISOString(), listing }];
    return [id, { subscriber, items }] as const;
  }));
  const delivered = new Set<string>();
  const batches: number[] = [];
  const duplicates: string[] = [];
  const keys: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string, opts: RequestInit) => {
    const url = new URL(input);
    const data = JSON.parse(String(opts.body ?? "null"));
    if (url.pathname === "/rest/v1/rpc/pending_alert_page") {
      return Response.json([...queue.values()].filter(row => row.subscriber.id > (data.after_user ?? 0)).slice(0, 100));
    }
    if (url.pathname === "/rest/v1/pending_listing_alerts" && opts.method === "DELETE") {
      const ids = url.searchParams.get("id");
      if (ids) ids.slice(4, -1).split(",").forEach(id => queue.delete(Number(id)));
      return Response.json([]);
    }
    if (url.pathname === "/emails/batch") {
      keys.push(new Headers(opts.headers).get("idempotency-key") ?? "");
      batches.push(data.length);
      if (batches.length === 2) return Response.json({ name: "application_error", message: "test" }, { status: 503 });
      const errors = batches.length === 6 ? [{ index: 0, message: "invalid" }] : [];
      const sent = data.slice(errors.length).map((mail: { to: string[] }) => {
        if (delivered.has(mail.to[0])) duplicates.push(mail.to[0]);
        delivered.add(mail.to[0]);
        return { id: mail.to[0] };
      });
      return Response.json({ data: sent, errors });
    }
    throw new Error("Unexpected call to " + url.pathname);
  });
  const send = () => sendSubscriberDigests(createAdminClient(), () => {});
  await assert.rejects(send(), /queued for retry/);
  assert.deepEqual(batches, [100, 100, 100, 100, 100]);
  assert.equal(delivered.size, 400);
  assert.equal(queue.size, 100);
  queue.get(101)!.subscriber.newsletter_paused = true;
  queue.get(102)!.subscriber.newsletter_cities = [];
  await assert.rejects(send(), /queued for retry/);
  assert.deepEqual([...queue.keys()], [103]);
  await send();
  await send();
  assert.deepEqual(batches.slice(5), [98, 1]);
  assert.equal(queue.size, 0);
  assert.equal(delivered.size, 498);
  assert.deepEqual(duplicates, []);
  assert.ok(keys.every(key => key.startsWith("listing-alerts/")));
});

test("dream alerts respect opt-out, recency, budget and overlap with city alerts", async (t) => {
  process.env.RESEND_API_KEY = "test";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:43917";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  const now = new Date().toISOString();
  const subject = { city: "Belmont", address: "1 Park St", beds: 3, baths: 2, sqft: 1700, property_type: "Single Family" };
  const listing = { ...subject, address: "2 Park St", price: 1000000, status: "active", redfin_url: "https://example.com", last_seen_at: now };
  const dream = { subject, budget: 1000000, updated_at: now };
  const subscriber = {
    dreams: [dream, dream], newsletter_approved: false, newsletter_cities: [], newsletter_locale: "en",
    filter_property_types: [], filter_price_ranges: [], filter_sqft_ranges: [], unsubscribe_token: "test",
  };
  const queue = [
    {}, { newsletter_approved: true, newsletter_cities: ["Belmont"] }, { newsletter_paused: true },
    { dreams: null }, { dreams: [{ ...dream, updated_at: "2099-01-01" }] },
    { dreams: [{ ...dream, budget: 999999 }] }, { dreams: [{ ...dream, subject: { ...subject, sqft: 4000 } }] },
  ].map((settings, id) => ({
    subscriber: { ...subscriber, ...settings, email: id + "@example.com" },
    items: [{ listing, queue_id: id, queued_at: now }],
  }));
  let messages: { to: string[]; html: string }[] = [];
  t.mock.method(globalThis, "fetch", async (input: string, opts: RequestInit) => {
    const path = new URL(input).pathname;
    if (path === "/rest/v1/rpc/pending_alert_page") return Response.json(queue);
    if (path === "/rest/v1/pending_listing_alerts") return Response.json([]);
    if (path === "/emails/batch") {
      messages = JSON.parse(String(opts.body));
      return Response.json({ data: messages.map(m => ({ id: m.to[0] })) });
    }
    throw new Error("Unexpected request");
  });
  await sendSubscriberDigests(createAdminClient(), () => {});
  assert.deepEqual(messages.map(m => m.to[0]), ["0@example.com", "1@example.com"]);
  for (const message of messages) {
    assert.equal(message.html.match(/2 Park St/g)?.length, 1);
    assert.match(message.html, /Manage dream homes/);
    assert.match(message.html, /unsubscribe\?token=/);
  }
});
