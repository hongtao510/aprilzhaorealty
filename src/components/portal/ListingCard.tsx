import { translator } from "@/lib/language";

export interface ListingRow {
  id: string;
  redfin_url: string;
  address: string;
  city: string;
  zip: string | null;
  price: number;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  year_built: number | null;
  property_type: string | null;
  image_url: string | null;
  first_seen_at?: string | null;
  status: string | null;
  days_on_market: number | null;
  last_seen_at: string | null;
}

function fmt(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

function statusBadge(status: string | null) {
  const s = (status || "").toLowerCase();
  // Redfin uses "active" for on-market. Anything else we style as neutral.
  if (s.includes("active") || s.includes("for sale") || s === "") {
    return { text: "For Sale", bg: "bg-emerald-600", fg: "text-white" };
  }
  if (s.includes("pending") || s.includes("contingent")) {
    return { text: status!, bg: "bg-amber-500", fg: "text-white" };
  }
  if (s.includes("off") || s.includes("sold") || s.includes("closed")) {
    return { text: "Off Market", bg: "bg-neutral-500", fg: "text-white" };
  }
  return { text: status!, bg: "bg-neutral-700", fg: "text-white" };
}

function daysAgo(iso: string | null, zh: boolean): string | null {
  if (!iso) return null;
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days <= 0) return zh ? "今天" : "today";
  if (days === 1) return zh ? "昨天" : "1 day ago";
  return zh ? `${days} 天前` : `${days} days ago`;
}

export function ListingCard({
  zh,
  l,
  variant,
}: {
  zh: boolean;
  l: ListingRow;
  variant: "active" | "closed";
}) {
  const t = translator(zh);
  const details = [
    l.beds ? `${l.beds} ${t("bd","卧")}` : null,
    l.baths ? `${l.baths} ${t("ba","卫")}` : null,
    l.sqft ? `${fmt(l.sqft)} ${t("sqft","平方英尺")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const closed = variant === "closed";
  const b = statusBadge(l.status);
  return (
    <a
      href={l.redfin_url}
      target="_blank"
      rel="noopener noreferrer"
      className={`group block bg-white border overflow-hidden transition-colors ${
        closed
          ? "border-neutral-200 opacity-75 hover:opacity-100 hover:border-neutral-400"
          : "border-neutral-200 hover:border-[#d4a012]"
      }`}
    >
      <div className="relative h-48 bg-neutral-100 overflow-hidden">
        {l.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={l.image_url}
            alt={l.address}
            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
              closed ? "grayscale group-hover:grayscale-0" : ""
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-5xl text-neutral-300">
            &#8962;
          </div>
        )}
        <span
          className={`absolute top-3 left-3 px-2.5 py-1 text-[10px] font-medium uppercase tracking-widest ${b.bg} ${b.fg}`}
        >
          {zh ? (closed ? "已下架" : "在售") : b.text}
        </span>
        {!closed && l.days_on_market != null && l.days_on_market >= 0 && (
          <span className="absolute top-3 right-3 px-2.5 py-1 text-[10px] font-medium uppercase tracking-widest bg-white/90 text-neutral-700">
            {l.days_on_market === 0 ? t("New", "新上架") : zh ? `上市 ${l.days_on_market} 天` : `${l.days_on_market}d on market`}
          </span>
        )}
      </div>
      <div className="p-5">
        <p
          className={`font-serif text-2xl mb-1 ${
            closed ? "text-neutral-500 line-through" : "text-neutral-900"
          }`}
        >
          ${fmt(l.price)}
        </p>
        <p
          className={`text-sm mb-2 ${
            closed ? "text-neutral-500" : "text-neutral-700"
          }`}
        >
          {l.address}
        </p>
        <p className="text-xs text-neutral-500 mb-3">
          {l.city}
          {l.zip ? ` ${l.zip}` : ""}
        </p>
        <p className="text-xs text-neutral-500 mb-1">
          {details}
          {l.year_built ? zh ? ` · ${l.year_built} 年建` : ` · Built ${l.year_built}` : ""}
        </p>
        {l.last_seen_at && (
          <p className="text-[11px] text-neutral-400">
            {closed ? t("Last seen", "最后在售") : t("Last verified", "最后更新")} {daysAgo(l.last_seen_at, zh)}
          </p>
        )}
      </div>
    </a>
  );
}
