import { haversineMiles } from "./comps/similarity";

export type HomeFacts = {
  address: string; city: string; zip: string | null; property_type: string;
  beds: number; baths: number; sqft: number;
  lot_sqft: number | null; year_built: number | null;
  latitude: number | null; longitude: number | null;
};

export type MarketHome = HomeFacts & {
  id: string; status: string; price: number; last_seen_at: string;
  days_on_market: number | null; image_url: string | null; redfin_url: string;
};

export const homeTypes = ["Single Family", "Townhouse", "Condo"];

export function homeType(type: string | null) {
  if (!type) return "";
  if (/^single family/i.test(type)) return homeTypes[0];
  if (/^town(house|home)/i.test(type)) return homeTypes[1];
  if (/^condo/i.test(type)) return homeTypes[2];
  return "";
}

const abbreviations: Record<string,string> = {
  street: "st", road: "rd", avenue: "ave", boulevard: "blvd", drive: "dr",
  circle: "cir", court: "ct", place: "pl", lane: "ln", terrace: "ter", parkway: "pkwy",
  california: "ca", unit: "", apt: "", usa: "",
};

export function words(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ")
    .map(w => abbreviations[w] ?? w).filter(Boolean);
}

export const homeKey = (home: HomeFacts) => words(home.address + " " + (home.zip || home.city)).join(" ");

export type DreamInput = { subject: HomeFacts; budget: number | null; alerts: boolean };
export type SavedDream = DreamInput & { id: string };

export function parseDream(input: unknown) {
  if (!input || typeof input !== "object" || !("subject" in input)) return null;
  const { subject: h, budget = null, alerts = false } = input as DreamInput;
  if (!h || typeof h.address !== "string" || h.address.length > 180 || !/^\d{1,8}\s+\S+/.test(h.address.trim()) ||
      typeof h.city !== "string" || !h.city.trim() || h.city.length > 80 ||
      !(h.zip == null || (typeof h.zip === "string" && h.zip.length <= 12)) || !homeTypes.includes(h.property_type) ||
      !Number.isSafeInteger(h.sqft) || h.sqft <= 0 || !Number.isSafeInteger(h.beds) || h.beds < 0 ||
      !Number.isFinite(h.baths) || h.baths < 0 ||
      ![h.latitude, h.longitude, h.lot_sqft, h.year_built].every(n => n == null || Number.isFinite(n)) ||
      (budget !== null && (!Number.isSafeInteger(budget) || budget <= 0)) || typeof alerts !== "boolean") return null;

  // Only persist the facts used by the matcher, never client-supplied IDs or URLs.
  const subject: HomeFacts = {
    address: h.address.trim(), city: h.city.trim(), zip: h.zip ?? null, property_type: h.property_type,
    beds: h.beds, baths: h.baths, sqft: h.sqft, lot_sqft: h.lot_sqft ?? null,
    year_built: h.year_built ?? null, latitude: h.latitude ?? null, longitude: h.longitude ?? null,
  };
  return { key: homeKey(subject), subject, budget, alerts };
}

export function references(query: string, rows: HomeFacts[]) {
  const terms = words(query);
  const found = new Map<string, HomeFacts>();
  for (const h of rows) {
    const parts = words([h.address, h.city, "CA", h.zip].join(" "));
    if (!homeType(h.property_type) || !terms.every((term,i) => parts.some(part =>
      i === terms.length - 1 && i > 0 ? part.startsWith(term) : part === term))) continue;
    if (!found.has(homeKey(h))) found.set(homeKey(h), { ...h, property_type: homeType(h.property_type) });
  }
  return Array.from(found.values()).slice(0,8);
}

export const freshSince = (now: number) => new Date(now - 72 * 3600_000).toISOString();

export function rankHomes(subject: HomeFacts, listings: MarketHome[], budget?: number, now = Date.now()) {
  const cutoff = Date.parse(freshSince(now));
  const seen = new Set<string>([homeKey(subject)]);
  const scored = [];
  for (const h of [...listings].sort((a,b) => Date.parse(b.last_seen_at) - Date.parse(a.last_seen_at))) {
    const verified = Date.parse(h.last_seen_at);
    if (h.status !== "active" || !(verified >= cutoff && verified <= now) ||
        !(h.price > 0) || (budget && h.price > budget) || !(h.sqft > 0) || h.beds == null || h.baths == null ||
        !homeType(h.property_type) || homeType(h.property_type) !== homeType(subject.property_type)) continue;
    const key = homeKey(h);
    if (seen.has(key) || (words(h.address).join(" ") === words(subject.address).join(" ") &&
        h.city.toLowerCase() === subject.city.toLowerCase())) continue;
    seen.add(key);
    const distance = h.latitude != null && h.longitude != null && subject.latitude != null && subject.longitude != null
      ? haversineMiles({ lat: h.latitude, lng: h.longitude }, { lat: subject.latitude, lng: subject.longitude }) : null;
    const sameCity = h.city.toLowerCase() === subject.city.toLowerCase();
    const sizeDiff = Math.abs(h.sqft - subject.sqft) / subject.sqft;
    const location = distance == null ? (sameCity ? 1 : 0.25) : Math.exp(-distance / 6);
    let score = 35 * Math.exp(-sizeDiff * 4) + 20 * Math.exp(-Math.abs(h.beds - subject.beds)) +
      15 * Math.exp(-Math.abs(h.baths - subject.baths)) + 20 * location;
    // Missing optional attributes are neutral, not evidence of a perfect match.
    score += h.year_built && subject.year_built ? 5 * Math.exp(-Math.abs(h.year_built - subject.year_built) / 30) : 2.5;
    score += h.lot_sqft && subject.lot_sqft ? 5 * Math.min(h.lot_sqft,subject.lot_sqft) / Math.max(h.lot_sqft,subject.lot_sqft) : 2.5;
    scored.push({ home: h, distance, score });
  }
  return scored.sort((a,b) => b.score - a.score || a.home.id.localeCompare(b.home.id)).slice(0,10);
}
