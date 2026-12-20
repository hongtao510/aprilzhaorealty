import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDream, rankHomes, references, type MarketHome } from "../src/lib/dream-homes";

const now = Date.parse("2026-12-20T00:00Z");
const target: MarketHome = {
  id: "a", address: "100 Park St", city: "Belmont", zip: "94002", price: 2000000, status: "active",
  beds: 3, baths: 2, sqft: 1800, property_type: "Single Family Residential", year_built: 1960,
  latitude: 37.52, longitude: -122.30, lot_sqft: 6000, image_url: null, redfin_url: "https://example.com",
  days_on_market: 3, last_seen_at: new Date(now).toISOString(),
};

test("address search normalizes street names and returns one record per home, preserving units", () => {
  const result = references("100 Park Street, Belmont CA 94002", [target, {...target,address:"100 Park Street"},
    {...target,address:"100 Park St #2"}, {...target,city:"San Carlos", zip:"94070"}]);
  assert.equal(result.length,2);
  assert.equal(result[0].property_type,"Single Family");
});

test("ranking excludes the subject, relistings, stale, pending, unaffordable and different property types", () => {
  const match = { ...target, id: "b", address: "101 Park St" };
  const results = rankHomes(target, [target, {...target,address:"100 Park Street"},match,
    {...match,id:"duplicate"}, {...match,address:"102 Park St",status:"pending"},
    {...match,address:"103 Park St",price:2000001}, {...match,address:"104 Park St",property_type:"Condo"},
    {...match,address:"105 Park St",last_seen_at:"2026-12-16"}], 2000000, now);
  assert.deepEqual(results.map(r=>r.home.id),["b"]);
});

test("closest ten homes win over more recently listed but dissimilar homes", () => {
  const homes = Array.from({length:14},(_,i)=>({...target,id:String(i),address:(200+i)+" Park St",sqft:1800+i*60}));
  assert.deepEqual(rankHomes(target, homes.reverse(), undefined, now).map(r=>r.home.id),
    Array.from({length:10},(_,i)=>String(i)));
});

test("save input defaults to no alerts and retains only validated home facts", () => {
  const subject = { ...target, property_type: "Single Family" };
  const saved = parseDream({ subject, key: "ignored", user_id: "other" });
  assert.ok(saved);
  assert.equal(saved.alerts, false);
  assert.equal(saved.key, "100 park st 94002");
  assert.equal("redfin_url" in saved.subject, false);
  assert.equal("user_id" in saved, false);
  assert.equal(parseDream({ subject, alerts: "false" }), null);
  assert.equal(parseDream({ subject, budget: -1 }), null);
  assert.equal(parseDream({ subject: { ...subject, address: "Unknown" } }), null);
  assert.equal(parseDream({ subject: { ...subject, sqft: 0 } }), null);
});
