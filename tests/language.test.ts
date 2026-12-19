import { test } from "node:test";
import assert from "node:assert/strict";
import { englishPath, isChinese, localPath, saleDate } from "../src/lib/language";
import { listings } from "../src/lib/data";
import { detail, summaries } from "../src/lib/listings-zh";

test("language paths preserve public routes and do not match similar prefixes", () => {
  for (const path of ["/", "/listings/29", "/contact?intent=sell", "/listings?city=San%20Mateo&year=2026"]) {
    assert.equal(localPath(path, false), path);
    const chinese = localPath(path, true);
    assert.ok(isChinese(chinese));
    assert.equal(englishPath(chinese), path);
  }
  assert.equal(localPath("/", true), "/zh");
  assert.equal(englishPath("/zhang"), "/zhang");
});

test("Chinese sale dates preserve month-only precision", () => {
  assert.equal(saleDate("Nov 6, 2023", true), "2023年11月6日");
  assert.equal(saleDate("Apr 2026", true), "2026年4月");
  assert.equal(saleDate("Apr 2026", false), "Apr 2026");
  assert.equal(saleDate(undefined, true), undefined);
});

test("every published listing has a Chinese summary and translated property details", () => {
  for (const home of listings) {
    assert.match(summaries[home.id], /\p{Script=Han}/u, home.address);
    for (const item of [home.garage, home.heating, home.cooling, home.propertyType, ...(home.features ?? [])]) {
      if (!item) continue;
      assert.match(detail(item, true), /\p{Script=Han}/u, item);
      assert.equal(detail(item, false), item);
    }
  }
});

test("listing highlights retain their specific meaning", () => {
  assert.equal(detail("Detached ADU", true), "独立附属住宅");
  assert.equal(detail("Attached Garage, 2 Car(s)", true), "连体车库、双车位");
  assert.equal(detail("Tesla Solar System", true), "Tesla 太阳能系统");
  assert.equal(detail("Spanish Style", true), "西班牙风格");
  assert.equal(detail("SF Skyline Views", true), "旧金山天际线");
});
