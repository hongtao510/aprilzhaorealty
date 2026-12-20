import Link from "@/components/LocalLink";
import { translator } from "@/lib/language";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  PRICE_RANGE_BUCKETS,
  SQFT_RANGE_BUCKETS,
  valueInAnyRange,
} from "@/lib/filter-ranges";
import { SortSelect } from "./SortSelect";

import { ListingCard, type ListingRow } from "@/components/portal/ListingCard";

type SortKey = "newest" | "price-asc" | "price-desc" | "size-asc" | "size-desc";

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "size-desc", label: "Size: Largest First" },
  { value: "size-asc", label: "Size: Smallest First" },
];

function parseSort(v: string | string[] | undefined): SortKey {
  const raw = Array.isArray(v) ? v[0] : v;
  const valid = SORT_OPTIONS.map((o) => o.value);
  return valid.includes(raw as SortKey) ? (raw as SortKey) : "newest";
}

function sortListings(rows: ListingRow[], key: SortKey): ListingRow[] {
  const cp = [...rows];
  switch (key) {
    case "price-asc":
      cp.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      cp.sort((a, b) => b.price - a.price);
      break;
    case "size-asc":
      // Listings without sqft sink to the bottom in ascending
      cp.sort((a, b) => (a.sqft ?? Infinity) - (b.sqft ?? Infinity));
      break;
    case "size-desc":
      cp.sort((a, b) => (b.sqft ?? -Infinity) - (a.sqft ?? -Infinity));
      break;
    case "newest":
    default:
      // Sort by Redfin's days-on-market (smaller = more recently listed).
      // Listings with a null count fall to the bottom. Tie-break on our
      // own first_seen_at so listings we just picked up lead the rest.
      cp.sort((a, b) => {
        const ad = a.days_on_market ?? Number.POSITIVE_INFINITY;
        const bd = b.days_on_market ?? Number.POSITIVE_INFINITY;
        if (ad !== bd) return ad - bd;
        const af = a.first_seen_at ?? "";
        const bf = b.first_seen_at ?? "";
        return bf.localeCompare(af);
      });
  }
  return cp;
}

interface ListingsProps {
  searchParams: Promise<{ sort?: string | string[]; welcome?: string }>;
}

export async function MatchingListings({
  searchParams,
  zh = false,
}: ListingsProps & { zh?: boolean }) {
  const t = translator(zh);
  const sp = await searchParams;
  const sortKey = parseSort(sp.sort);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/portal/listings");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "newsletter_approved, newsletter_paused, newsletter_cities, filter_property_types, filter_price_ranges, filter_sqft_ranges, filter_min_beds, filter_min_baths"
    )
    .eq("id", user.id)
    .single();

  if (profileError) throw new Error("Could not load preferences");
  const cities = (profile?.newsletter_cities ?? []) as string[];
  const propTypes = (profile?.filter_property_types ?? []) as string[];
  const priceRanges = (profile?.filter_price_ranges ?? []) as string[];
  const sqftRanges = (profile?.filter_sqft_ranges ?? []) as string[];
  const minBeds = profile?.filter_min_beds ?? null;
  const minBaths = profile?.filter_min_baths ?? null;

  // Query applies city/type/bed/bath at the DB; price + sqft ranges
  // (multi-select unions) are filtered in memory since PostgREST can't
  // express "falls into ANY of these disjoint ranges" cleanly.
  // Active AND off-market are both fetched so users can see recent
  // closures alongside current listings.
  let query = supabase
    .from("redfin_listings")
    .select(
      "id, redfin_url, address, city, zip, price, beds, baths, sqft, year_built, property_type, image_url, first_seen_at, status, days_on_market, last_seen_at"
    );

  if (cities.length > 0) query = query.in("city", cities);
  if (propTypes.length > 0) query = query.in("property_type", propTypes);
  if (minBeds != null) query = query.gte("beds", minBeds);
  if (minBaths != null) query = query.gte("baths", minBaths);

  const { data, error } = await query
    .order("status", { ascending: true })
    .order("first_seen_at", { ascending: false })
    .limit(500); // over-fetch; we trim after in-memory range filter below

  if (error) throw new Error("Could not load listings");
  const prelim = (data ?? []) as ListingRow[];
  const matching = prelim.filter(
    (l) =>
      valueInAnyRange(l.price, priceRanges, PRICE_RANGE_BUCKETS) &&
      valueInAnyRange(l.sqft, sqftRanges, SQFT_RANGE_BUCKETS)
  );

  // Split active vs closed so we can render them in two sections, each
  // independently sorted by the user's chosen sort key.
  const activeAll = matching.filter(
    (l) => (l.status || "").toLowerCase() === "active"
  );
  const closedAll = matching.filter(
    (l) => (l.status || "").toLowerCase() !== "active"
  );
  const active = sortListings(activeAll, sortKey).slice(0, 60);
  const closed = sortListings(closedAll, sortKey).slice(0, 30);

  const noCities = cities.length === 0;

  return (
    <main className="max-w-6xl mx-auto px-6 lg:px-8 py-12">
      <p className="text-[#d4a012] text-xs uppercase tracking-[0.3em] mb-2">
        {t("Your Portal", "客户中心")}
      </p>
      <h1 className="font-serif text-4xl text-neutral-900 mb-3">
        {t("Browse Listings", "浏览房源")}
      </h1>
      <div className="w-16 h-0.5 bg-[#d4a012] mb-8" />

      {sp.welcome === "1" && profile.newsletter_approved && !profile.newsletter_paused && !noCities && (
        <p role="status" className="mb-6 border-l-2 border-[#193631] bg-emerald-50 p-4 text-sm text-[#193631]">
          {t("Your alerts are active. We'll email you when new homes match.", "订阅已开通。有符合条件的新房源时，您会收到邮件。")}
        </p>
      )}
      <div className="mb-8 flex items-center justify-between flex-wrap gap-4">
        <div className="text-sm text-neutral-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="font-medium text-neutral-900">
              {active.length}
            </span>{" "}
            {t("active", "套在售")}
          </span>
          <span className="mx-3 text-neutral-300">·</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-neutral-400" />
            <span className="font-medium text-neutral-900">
              {closed.length}
            </span>{" "}
            {t("off market", "套已下架")}
          </span>
          {cities.length > 0 && (
            <>
              <span className="mx-3 text-neutral-300">·</span>
              <span className="text-neutral-500">{cities.join(", ")}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          <SortSelect current={sortKey} options={zh ? SORT_OPTIONS.map((o, i) => ({ ...o, label: ["最新", "价格从低到高", "价格从高到低", "面积从大到小", "面积从小到大"][i] })) : SORT_OPTIONS} />
          <Link
            href="/portal"
            className="px-5 py-2 border border-neutral-300 text-xs uppercase tracking-wider text-neutral-600 hover:border-[#d4a012] hover:text-[#d4a012] transition-colors"
          >
            {t("Edit preferences", "调整条件")}
          </Link>
        </div>
      </div>

      {noCities ? (
        <div className="bg-neutral-50 p-10 text-center">
          <p className="text-neutral-500 mb-6">
            {t("Pick at least one city to start browsing listings.", "请先选择至少一个地区。")}
          </p>
          <Link
            href="/portal"
            className="inline-block px-8 py-3 bg-[#d4a012] text-white text-xs uppercase tracking-[0.15em] hover:bg-[#b8890f] transition-colors"
          >
            {t("Set preferences", "设置偏好")}
          </Link>
        </div>
      ) : active.length === 0 && closed.length === 0 ? (
        <div className="bg-neutral-50 p-10 text-center">
          <p className="text-neutral-600 mb-2">
            {t("No listings match your filters right now.", "暂时没有匹配的房源。")}
          </p>
          <p className="text-neutral-500 text-sm">
            {t("Try relaxing a filter or check again tomorrow.", "请放宽筛选条件，或明天再来看看。")}
          </p>
        </div>
      ) : (
        <>
          {active.length > 0 && (
            <section className="mb-14">
              <header className="flex items-baseline gap-3 mb-5 pb-3 border-b border-neutral-200">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h2 className="font-serif text-2xl text-neutral-900">
                  {t("Active", "在售房源")}
                </h2>
                <span className="text-sm text-neutral-500">
                  {zh ? `${active.length} 套` : `${active.length} currently for sale`}
                </span>
              </header>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {active.map((l) => (
                  <ListingCard zh={zh} key={l.id} l={l} variant="active" />
                ))}
              </div>
            </section>
          )}

          {closed.length > 0 && (
            <section>
              <header className="flex items-baseline gap-3 mb-5 pb-3 border-b border-neutral-200">
                <span className="w-2.5 h-2.5 rounded-full bg-neutral-400" />
                <h2 className="font-serif text-2xl text-neutral-500">
                  {t("Off Market", "已下架房源")}
                </h2>
                <span className="text-sm text-neutral-500">
                  {zh ? `${closed.length} 套` : `${closed.length} recently removed or sold`}
                </span>
              </header>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {closed.map((l) => (
                  <ListingCard zh={zh} key={l.id} l={l} variant="closed" />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
