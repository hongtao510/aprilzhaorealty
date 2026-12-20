import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyPreferences, parsePreferences, preferenceColumns } from "../src/lib/alert-preferences";
import { emailLinkMessage, issueToken, tokenDigest } from "../src/lib/email-links";
import { buildSubscriberDigestHtml } from "../src/lib/email-templates";
import { PRICE_RANGE_BUCKETS, valueInAnyRange } from "../src/lib/filter-ranges";
import { isEmailAddress } from "../src/lib/email-address";

test("email field and server require a complete address", () => {
  for (const value of ["bad@bad", "a..b@example.com", "x@y..com", "x@-domain.com", "a@b@c.com", "x@.com"]) {
    assert.equal(isEmailAddress(value), false, value);
  }
  assert.ok(isEmailAddress("buyer+alerts@sub.example.com"));
});

test("a home at a budget boundary belongs only to the higher tier", () => {
  assert.equal(valueInAnyRange(1_000_000, ["0-1m"], PRICE_RANGE_BUCKETS), false);
  assert.equal(valueInAnyRange(1_000_000, ["1m-1.5m"], PRICE_RANGE_BUCKETS), true);
  assert.equal(valueInAnyRange(4_000_000, ["3m-4m"], PRICE_RANGE_BUCKETS), false);
});

test("subscription requires a supported city and valid filter keys", () => {
  assert.equal(parsePreferences(emptyPreferences), null);
  assert.deepEqual(parsePreferences(emptyPreferences, true), emptyPreferences);
  assert.equal(parsePreferences({ cities: ["Palo Alto"] }), null);
  for (const invalid of [{ filter_price_ranges: ["1m"] }, { filter_min_beds: -1 }, { filter_min_baths: 1.9 },
    { filter_property_types: ["Any"] }, { filter_sqft_ranges: [0] }]) {
    assert.equal(parsePreferences({ cities: ["Belmont"], ...invalid }), null);
  }
});

test("subscriber updates retain filters without taking admin fields from the form", () => {
  const prefs = parsePreferences({
    cities: ["Belmont", "Belmont"], filter_min_baths: 1.5, filter_price_ranges: ["1m-1.5m", "1.5m-2m"],
    role: "admin", newsletter_approved: true, newsletter_paused: false,
  });
  assert.ok(prefs);
  assert.deepEqual(preferenceColumns(prefs), {
    newsletter_cities: ["Belmont"], filter_min_beds: null, filter_min_baths: 1.5,
    filter_price_ranges: ["1m-1.5m", "1.5m-2m"], filter_property_types: [], filter_sqft_ranges: [],
  });
});

test("email links are unique, locale-specific and not included in query strings", () => {
  const token = issueToken();
  assert.notEqual(token, issueToken());
  assert.notEqual(tokenDigest(token), token);
  const msg = emailLinkMessage("https://example.com", token, { ...emptyPreferences, cities: ["Belmont"] }, true);
  assert.ok(msg.html.includes("https://example.com/zh/signup/confirm#" + token));
  assert.match(msg.text, /Belmont/);
  assert.match(msg.subject, /订阅/);
  const login = emailLinkMessage("https://example.com", token, null, false);
  assert.match(login.subject, /Sign in/);
  assert.doesNotMatch(login.text, /replace/);
});

test("Chinese digests point to the Chinese preference page", () => {
  const html = buildSubscriberDigestHtml({ email: "test@example.com", full_name: "", unsubscribe_token: "example" }, [], "https://example.com", true);
  assert.match(html, /修改订阅条件/);
  assert.match(html, /example.com\/zh\/portal/);
  assert.match(html, /退订房源邮件/);
  assert.match(html, /token=example&amp;lang=zh/);
});
