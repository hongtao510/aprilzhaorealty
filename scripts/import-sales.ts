import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { createAdminClient } from "../src/lib/supabase/admin";
import { listings } from "../src/lib/data";
import { pacificToday, portfolioSales, readSalesCSV, saleDate } from "./sales-data";

async function main() {
  const { values: args } = parseArgs({ options: {
    source: { type: "string" }, file: { type: "string" }, date: { type: "string" }, apply: { type: "boolean" },
  } });
  const source = args.source;
  if (source !== "portfolio" && source !== "mls" && source !== "redfin")
    throw Error("Choose --source portfolio, mls or redfin");
  if (source !== "portfolio" && (!args.file || !args.date)) throw Error("Provide --file and --date YYYY-MM-DD");
  const exported = saleDate(args.date ?? pacificToday());
  if (exported > pacificToday()) throw Error("Future export date");
  const { rows, skipped } = source === "portfolio" ? portfolioSales(listings)
    : { rows: readSalesCSV(readFileSync(args.file!, "utf8"), source, exported), skipped: [] };
  if (!rows.length || rows.length > 5000) throw Error("Expected 1 to 5000 sales per export");
  console.log({ source, exported, rows: rows.length, zipCodes: [...new Set(rows.map(s => s.zip_code))],
    skippedPortfolioIds: skipped, apply: !!args.apply });
  if (!args.apply) return;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    throw Error("Load the server environment before using --apply");
  }
  const { data, error } = await createAdminClient().rpc("import_valuation_sales", {
    p_source: source, p_exported_on: exported, p_rows: rows,
  });
  if (error) throw Error(error.message);
  console.log(data);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
