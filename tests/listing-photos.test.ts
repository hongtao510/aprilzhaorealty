import assert from "node:assert/strict";
import test from "node:test";
import {
  fillMissingListingPhotos,
  isPublicListingPhoto,
  mlsPhotoCandidates,
  resolveListingPhoto,
  type PhotoListing,
} from "../src/lib/listing-photos";
import { buildSubscriberDigestHtml } from "../src/lib/email-templates";

const listing: PhotoListing = {
  id: "ridge",
  mls_number: "ML82062953",
  redfin_url: "https://www.redfin.com/CA/Belmont/1518-Ridge-Rd-94002/home/767482",
};
const photo = "https://ssl.cdn-redfin.com/photo/8/bigphoto/953/ML82062953_0.jpg";
const signal = () => AbortSignal.timeout(1000);
const jpeg = () => new Response(null, { headers: { "content-type": "image/jpeg", "content-length": "45000" } });

test("photo lookup uses a known MLS source and rejects ambiguous or malicious identifiers", () => {
  assert.equal(mlsPhotoCandidates(" ml82062953 ")[0], photo);
  for (const mls of [null, "", "82062953", "ML1", "ML82062953/../other"]) {
    assert.deepEqual(mlsPhotoCandidates(mls), []);
  }
});

test("MLS photo resolution works without visiting the blocked listing page", async () => {
  const requests: string[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    requests.push(String(url));
    assert.equal(init?.method, "HEAD");
    assert.equal(init?.redirect, "error");
    return jpeg();
  };
  assert.equal(await resolveListingPhoto(listing, signal(), fetcher), photo);
  assert.deepEqual(requests, [photo]);
});

test("a missing full-size image falls back to a verified thumbnail", async () => {
  const candidates = mlsPhotoCandidates(listing.mls_number);
  const fetcher: typeof fetch = async (url) => String(url) === candidates[0]
    ? new Response(null, { status: 404 }) : jpeg();
  assert.equal(await resolveListingPhoto(listing, signal(), fetcher), candidates[1]);
});

test("photo validation rejects challenges, HTML, empty files, redirects and untrusted hosts", async () => {
  for (const response of [
    new Response(null, { status: 202, headers: { "content-type": "image/jpeg" } }),
    new Response("<html>challenge</html>", { headers: { "content-type": "text/html" } }),
    new Response(null, { headers: { "content-type": "image/jpeg", "content-length": "0" } }),
    new Response(null, { status: 302, headers: { location: "https://example.com/image.jpg" } }),
  ]) {
    assert.equal(await isPublicListingPhoto(photo, signal(), async () => response), false);
  }
  assert.equal(await isPublicListingPhoto("https://example.com/photo/8/image.jpg", signal(), async () => {
    assert.fail("Untrusted hosts must not be fetched");
  }), false);
});

test("other MLS sources use verified page metadata, not an invented source ID", async () => {
  const otherPhoto = "https://ssl.cdn-redfin.com/photo/10/bigphoto/123/123456123_1.jpg";
  const fetcher: typeof fetch = async (_url, init) => init?.method === "HEAD"
    ? jpeg() : new Response('<img src="' + otherPhoto + '">');
  assert.equal(await resolveListingPhoto({ ...listing, mls_number: "123456123" }, signal(), fetcher), otherPhoto);
  assert.equal(await resolveListingPhoto({ ...listing, mls_number: null }, signal(),
    async () => new Response(null, { status: 202 })), null);
});

test("missing photos remain retryable and save failures are not counted as success", async () => {
  let attempts = 0;
  const saved: string[] = [];
  const options = {
    log: () => {},
    resolve: async () => ++attempts === 1 ? null : photo,
    save: async (_listing: PhotoListing, url: string) => { saved.push(url); },
  };
  assert.deepEqual(await fillMissingListingPhotos([listing], options), { saved: 0, failed: 1, deferred: 0 });
  assert.deepEqual(await fillMissingListingPhotos([listing], options), { saved: 1, failed: 0, deferred: 0 });
  assert.deepEqual(saved, [photo]);
  assert.deepEqual(await fillMissingListingPhotos([listing], {
    ...options, save: async () => { throw new Error("database unavailable"); },
  }), { saved: 0, failed: 1, deferred: 0 });
});

test("photo work is deferred when the cron has no remaining photo budget", async () => {
  assert.deepEqual(await fillMissingListingPhotos([listing], {
    budgetMs: 0,
    log: () => {},
    resolve: async () => { assert.fail("No network work after the deadline"); },
    save: async () => { assert.fail("No writes after the deadline"); },
  }), { saved: 0, failed: 0, deferred: 1 });
});

test("a resolved photo produces an image in the email, not the house placeholder", () => {
  const html = buildSubscriberDigestHtml(
    { email: "test@example.com", full_name: null, unsubscribe_token: "test" },
    [{
      redfin_url: listing.redfin_url, address: "1518 Ridge Rd", city: "Belmont",
      zip: "94002", price: 3188000, beds: 5, baths: 4, sqft: 2700,
      year_built: 1948, days_on_market: 1, image_url: photo,
    }],
    "https://aprilzhaohome.com",
  );
  assert.ok(html.includes('<img src="' + photo + '"'));
  assert.ok(!html.includes("&#8962;"));
});
