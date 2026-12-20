import { parse } from "csv-parse/sync";
import type { Listing } from "../src/lib/types";

export const pacificToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Los_Angeles" });

export function saleDate(raw: string) {
  let iso = raw;
  const us = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const named = raw.match(/^([A-Za-z]{3})[ -](\d{1,2}),?[ -](\d{4})$/);
  if (us) iso = [us[3], us[1].padStart(2, "0"), us[2].padStart(2, "0")].join("-");
  if (named) {
    const m = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(named[1].toLowerCase()) + 1;
    iso = [named[3], String(m).padStart(2, "0"), named[2].padStart(2, "0")].join("-");
  }
  const date = new Date(iso);
  if (!/^\d{4}-\d\d-\d\d$/.test(iso) || !Number.isFinite(+date) || date.toISOString().slice(0,10) !== iso)
    throw Error("expected exact closing date (YYYY-MM-DD, M/D/YYYY or Mon D, YYYY)");
  return iso;
}

function numberField(value: string, field: string, minimum: number, integer = false) {
  const cleaned = field === "sold price" ? value.replace(/^\$/, "") : value;
  const n = Number(cleaned.replaceAll(",", ""));
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(cleaned) ||
      !Number.isFinite(n) || n < minimum || (integer && !Number.isSafeInteger(n))) throw Error("invalid " + field);
  return n;
}

export function portfolioSales(listings: Listing[]) {
  const rows = [];
  const skipped: string[] = [];
  for (const home of listings) {
    if (home.status !== "sold" || home.city !== "Belmont, CA 94002" || home.propertyType !== "Single Family") continue;
    if (!home.soldDate || !/\b\d{1,2},/.test(home.soldDate)) {
      skipped.push(home.id);
      continue;
    }
    rows.push({
      mls_number: home.mlsNumber ?? null, address: home.address, city: "Belmont", state: "CA", zip_code: "94002",
      property_type: home.propertyType, sold_date: saleDate(home.soldDate), sold_price: home.price, sqft: home.sqft,
      beds: home.bedrooms, baths: home.bathrooms, year_built: home.yearBuilt ?? null,
    });
  }
  return { rows, skipped };
}

const header = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function readSalesCSV(csv: string, source: "mls" | "redfin", exported: string) {
  const records: Record<string, string>[] = parse(csv, {
    bom: true, skip_empty_lines: true, trim: true, columns: (names: string[]) => names.map(header),
  });
  const seen = new Set<string>();
  return records.map((record, index) => {
    const get = (...keys: string[]) => keys.map(key => record[key]?.trim()).find(Boolean) ?? "";
    try {
      const status = get("status","standardstatus","mlsstatus");
      if (!/^(sold|closed|sld)$/i.test(status) &&
          !(source === "redfin" && !status && /^past sale$/i.test(get("saletype")))) throw Error("not a closed sale");
      const address = get("address","streetaddress","unparsedaddress");
      const city = get("city");
      const state = get("state","stateorprovince").toUpperCase();
      const zip_code = get("zip","zipcode","postalcode","ziporpostalcode");
      if (!address || !city || state !== "CA" || !/^\d{5}$/.test(zip_code)) throw Error("invalid address, city, state or ZIP");
      const sold_date = saleDate(get("closedate","solddate","saledate"));
      if (sold_date > exported) throw Error("closing after export");
      const key = [header(address),zip_code,sold_date].join("|");
      if (seen.has(key)) throw Error("duplicate closing");
      seen.add(key);
      const type = header(get("propertysubtype","propertytype"));
      const property_type = ["singlefamily","singlefamilyresidential","singlefamilyresidence","sfr"].includes(type) ? "Single Family"
        : ["townhouse","townhome"].includes(type) ? "Townhouse"
        : ["condo","condominium","condocoop"].includes(type) ? "Condo" : null;
      if (!property_type) throw Error("unsupported property type");
      const lat = get("latitude"), lng = get("longitude");
      if (!!lat !== !!lng) throw Error("incomplete coordinates");
      const listed = get("listingcontractdate","listdate","listeddate");
      const lot = get("lotsizesquarefeet","lotsqft") || (source === "redfin" ? get("lotsize") : "");
      return {
        address, city, state, zip_code, property_type, sold_date,
        sold_price: numberField(get("closeprice","soldprice","saleprice") || (source === "redfin" ? get("price") : ""), "sold price", 1),
        mls_number: get("mlsnumber","listingid","mls").toUpperCase() || null,
        listed_date: listed ? saleDate(listed) : null,
        beds: numberField(get("beds","bedrooms","bedroomstotal"), "beds", 0, true),
        baths: numberField(get("baths","bathrooms","bathroomstotaldecimal"), "baths", 0),
        sqft: numberField(get("sqft","squarefeet","livingarea"), "sqft", 1, true),
        lot_sqft: lot ? numberField(lot,"lot sqft",1,true) : null,
        year_built: get("yearbuilt") ? numberField(get("yearbuilt"),"year built",1700,true) : null,
        latitude: lat ? numberField(lat,"latitude",32) : null, longitude: lng ? numberField(lng,"longitude",-125) : null,
      };
    } catch (error) {
      throw Error("Record " + (index + 1) + ": " + (error as Error).message);
    }
  });
}
