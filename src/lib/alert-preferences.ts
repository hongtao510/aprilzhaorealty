import { isValidPriceKey, isValidSqftKey } from "./filter-ranges";
import { FEATURED_CITIES } from "./redfin-listings";

export const cities = FEATURED_CITIES.map((city) => city.name);
export const propertyTypes = ["Single Family Residential", "Condo/Co-op", "Townhouse"];
export const beds = [1, 2, 3, 4, 5, 6];
export const baths = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5];

export interface Preferences {
  cities: string[];
  filter_property_types: string[];
  filter_price_ranges: string[];
  filter_sqft_ranges: string[];
  filter_min_beds: number | null;
  filter_min_baths: number | null;
}

export const emptyPreferences: Preferences = {
  cities: [], filter_property_types: [], filter_price_ranges: [], filter_sqft_ranges: [],
  filter_min_beds: null, filter_min_baths: null,
};

function validList(value: unknown, valid: (key: string) => boolean) {
  if (!Array.isArray(value) || value.length > 30 ||
    !value.every((v) => typeof v === "string" && valid(v))) return null;
  return [...new Set<string>(value)];
}

// Return only subscriber-controlled fields. Empty cities are allowed only for an explicit unsubscribe.
export function parsePreferences(input: unknown, allowEmpty = false): Preferences | null {
  if (!input || typeof input !== "object") return null;
  const p = input as Partial<Preferences>;
  const selected = validList(p.cities, (city) => cities.includes(city));
  const types = validList(p.filter_property_types ?? [], (type) => propertyTypes.includes(type));
  const prices = validList(p.filter_price_ranges ?? [], isValidPriceKey);
  const sizes = validList(p.filter_sqft_ranges ?? [], isValidSqftKey);
  if (!selected || (!allowEmpty && !selected.length) || !types || !prices || !sizes ||
    (p.filter_min_beds != null && !beds.includes(p.filter_min_beds)) ||
    (p.filter_min_baths != null && !baths.includes(p.filter_min_baths))) return null;
  return {
    cities: selected, filter_property_types: types, filter_price_ranges: prices, filter_sqft_ranges: sizes,
    filter_min_beds: p.filter_min_beds ?? null, filter_min_baths: p.filter_min_baths ?? null,
  };
}

export function preferenceColumns({ cities, ...filters }: Preferences) {
  return { newsletter_cities: cities, ...filters };
}
