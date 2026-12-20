# Sales data and buyer matching

## Separate sources

- Keep valuation research in the private `valuation` schema. Never treat an asking price, a status change or a cached CMA as a sale. The initial Belmont portfolio sample excludes records without day-level closing dates. It is not a representative market sample.
- The client portal's Similar homes search uses address facts from the existing inventory (including off-market rows) and portfolio-sourced sales only. Imported MLS and Redfin sales stay private. Research rights alone do not grant buyer-facing display rights. Unknown addresses require manually entered details. No owner or buyer contact data is needed.
- Only same-type listings marked active and observed within 72 hours qualify. Results are ranked by size, bedrooms, bathrooms, distance (city if coordinates are unavailable), lot size and construction year. No price cap applies unless entered. No saved alerts are created.

## Loading sales

Apply `supabase/migrations/20261220055629_valuation_sales.sql` once, after the original inventory schema. The server-only RPCs need service-role access. Do not expose the valuation schema in the Data API or put keys in client code. Keep authorized CSV files in the git-ignored `valuation-imports/` directory or outside the repository.

Request 3-5 years of Belmont 94002 closed single-family sales, with explicit rights for internal analytics. For CSV files, include these columns (one transaction per row, UTF-8):

```csv
Status,ListingId,CloseDate,ClosePrice,PropertySubType,Address,City,State,PostalCode,BedroomsTotal,BathroomsTotalDecimal,LivingArea,LotSizeSquareFeet,YearBuilt,Latitude,Longitude,ListingContractDate
```

Use Closed or Sold; dates as YYYY-MM-DD; living area and lot in square feet. Address is street and unit only. Include listing IDs whenever possible; lot, year, coordinate pair and listing date are optional. Never include contact details or private remarks. For an authorized sold Redfin export use `--source redfin` instead; PRICE is accepted only on a sold row. No new automated downloads are configured.

```sh
npm run sales:import -- --source portfolio
npm run sales:import -- --source mls --date 2026-12-19 --file valuation-imports/belmont.csv
```

Replace the date with the actual export date. These commands validate locally; they do not preview database conflicts. For a write, load NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the server environment and append `--apply`. Each file (1-5000 records) is a single transaction. Invalid rows and conflicting keys stop the batch. Correct the source and rerun; never remove the production row to force an import.

A normalized street + ZIP + closing date identifies a sale. Distinct dates preserve repeat sales. MLS number is an additional unique key. Resolve changes of date, MLS ID or street spelling by hand when they conflict. Prefer MLS over Redfin over portfolio. Older exports within a source cannot replace newer ones. Omitted optional fields preserve known values. The corrections table stores prior versions. A missing row is not a deletion.

## Maintenance

1. Daily: monitor the existing active feed, last-seen times by city and photo coverage. Investigate missing cities or zero fresh listings. Never extend the freshness cutoff to mask feed failures.
2. Weekly: import the last 60 days of authorized closings, overlapping the previous load for delayed reports and corrections. Compare the batch totals to the export. No automatic MLS job until licensed credentials and data terms are confirmed.
3. Monthly: reconcile a full year against the source, resolve address/ID variants and rescissions, review correction counts and missing fields, check backup recovery and retention obligations. Verify import permissions before adding sources.

```sql
select source, exported_on, imported_at, row_count, inserted, corrected, skipped
from valuation.imports order by imported_at desc limit 10;

select zip_code, property_type, count(*), min(sold_date), max(sold_date),
  count(latitude) as geocoded, count(lot_sqft) as with_lot, count(listed_date) as with_listing_date
from valuation.sales group by 1,2;

select city, count(*) as marked_active, max(last_seen_at),
  count(*) filter(where last_seen_at >= now() - interval '72 hours') as fresh
from public.redfin_listings where status = 'active' group by city;
```

For historical tests, `public.valuation_comps(zip, type, from_date, before_date)` filters closings in a half-open window. Use a pre-listing cutoff and exclude the target property. It returns latest corrected facts, not a reconstruction of what was known on any past day. Archive dated, permitted exports for point-in-time research and verify source coverage before claiming accuracy.
