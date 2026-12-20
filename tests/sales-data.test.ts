import assert from "node:assert/strict";
import { test } from "node:test";
import { readSalesCSV, saleDate } from "../scripts/sales-data";

const header = "Status,ListingId,CloseDate,ClosePrice,PropertySubType,Address,City,State,PostalCode,BedroomsTotal,BathroomsTotalDecimal,LivingArea,LotSizeSquareFeet";
const row = 'Closed,ML1,3/2/2026,"$2,050,000",Single Family Residence,"123 Main St, Unit 2",Belmont,CA,94002,3,2.5,1800,6000';
const parse = (body: string) => readSalesCSV(header + "\n" + body, "mls", "2026-12-01");

test("structured closing export keeps quoted addresses, money, fractional baths and exact dates", () => {
  const [sale] = parse(row);
  assert.equal(sale.sold_price,2050000);
  assert.equal(sale.address,"123 Main St, Unit 2");
  assert.equal(sale.sold_date,"2026-03-02");
  assert.equal(sale.baths,2.5);
  assert.equal(sale.lot_sqft,6000);
});

test("reject ambiguous dates, active listings, future closings, duplicate rows and asking prices", () => {
  assert.throws(()=>saleDate("Apr 2026"));
  assert.throws(()=>saleDate("2025-02-29"));
  assert.throws(()=>parse(row.replace("Closed","Active")));
  assert.throws(()=>parse(row.replace("3/2/2026","12/2/2026")));
  assert.throws(()=>parse(row+"\n"+row));
  assert.throws(()=>readSalesCSV(header.replace("ClosePrice","ListPrice")+"\n"+row,"mls","2026-12-01"));
});

test("Redfin-style sold export normalizes column names and leaves unknown fields null", () => {
  const input = "SALE TYPE,SOLD DATE,PRICE,PROPERTY TYPE,ADDRESS,CITY,STATE,ZIP OR POSTAL CODE,BEDS,BATHS,SQUARE FEET\n" +
    "PAST SALE,Mar-2-2026,2000000,Single Family Residential,99 Park St,Belmont,CA,94002,4,2,1900";
  const [sale] = readSalesCSV(input,"redfin","2026-12-01");
  assert.equal(sale.property_type,"Single Family");
  assert.equal(sale.lot_sqft,null);
});
