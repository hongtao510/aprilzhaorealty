import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, Monitor, Smartphone, Tablet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { duration } from "@/lib/visits";

type Ranking = { label: string; total: number };
type Visit = {
  started: string; latest: string; email: string | null; full_name: string | null;
  source: string; region: string | null; device: string; pages: number; duration: number;
  journey: { path: string; duration: number }[];
};
type Report = {
  visits: number; pages: number; members: number; average: number;
  sources: Ranking[]; locations: Ranking[]; popular: Ranking[]; rows: Visit[] | null;
};

const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

export default async function VisitorsPage({ searchParams }: {
  searchParams: Promise<{ days?: string; page?: string; audience?: string }>;
}) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?redirect=/admin/visitors");
  const { data: me } = await db.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "admin") redirect("/portal");

  const params = await searchParams;
  const days = [1, 7, 30, 90].includes(Number(params.days)) ? Number(params.days) : 7;
  const audience = params.audience === "members" || params.audience === "guests" ? params.audience : "all";
  const page = Math.min(1000000, Math.max(1, Math.floor(Number(params.page)) || 1));
  const result = await createAdminClient().rpc("visitor_report", { p_days: days, p_audience: audience, p_page: page });
  if (result.error || !result.data) return <p role="alert">Visitor data unavailable. <Link href="/admin/visitors" className="underline">Retry</Link></p>;
  const report: Report = result.data;
  const pages = Math.max(1, Math.ceil(report.visits / 25));
  const href = (n: number) => `?days=${days}&audience=${audience}&page=${n}`;
  if (page > pages) redirect("/admin/visitors" + href(pages));

  return <main className="mx-auto max-w-6xl text-neutral-900">
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="mb-2 text-xs uppercase text-[#896104]">Admin</p>
        <h1 className="font-serif text-4xl">Visitors</h1>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <Filter label="Date range" options={[["1","24h"],["7","7d"],["30","30d"],["90","90d"]]}
          active={String(days)} prefix={"?audience=" + audience + "&days="} />
        <Filter label="Visitor type" options={[["all","All"],["guests","Guests"],["members","Signed in"]]}
          active={audience} prefix={"?days=" + days + "&audience="} />
      </div>
    </div>
    <div className="my-7 grid grid-cols-2 gap-y-5 border-y border-neutral-200 py-5 lg:grid-cols-4">
      {[
        ["Visits", report.visits.toLocaleString("en-US")], ["Page views", report.pages.toLocaleString("en-US")],
        ["Avg. active time", report.visits ? duration(report.average) : "N/A"],
        ["Signed-in visits", report.members.toLocaleString("en-US")],
      ].map(([label, value]) => <div key={label}>
        <p className="mb-1 text-sm text-neutral-600">{label}</p>
        <strong className="text-2xl font-medium tabular-nums">{value}</strong>
      </div>)}
    </div>
    {!report.rows?.length ? <p className="py-12 text-center text-neutral-500">No visits in this period.</p> : <>
      <div className="grid gap-7 xl:grid-cols-3">
        <RankingList title="Traffic sources" rows={report.sources} total={report.visits} />
        <RankingList title="Approx. locations" rows={report.locations} total={report.visits} />
        <RankingList title="Top pages" rows={report.popular} total={report.pages} />
      </div>
      <div className="mb-4 mt-10 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl">Recent visits</h2>
        <span className="text-xs text-neutral-500">Pacific time · 30 min session timeout</span>
      </div>
      <div className="divide-y divide-neutral-200 border-y border-neutral-200 text-sm">
        {report.rows.map((row, i) => {
          const Device = row.device === "Mobile" ? Smartphone : row.device === "Tablet" ? Tablet : Monitor;
          return <details key={row.started + i} className="group">
            <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 py-4 hover:bg-neutral-50 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
              <span className="min-w-0 truncate font-medium" title={row.email ?? undefined}>{row.full_name || row.email || "Guest"}
                <span className="block text-xs font-normal text-neutral-500">{dateFormat.format(new Date(row.started))}</span>
              </span>
              <span className="col-span-3 row-start-2 min-w-0 truncate lg:col-span-1 lg:col-start-2 lg:row-start-1" title={row.source}>
                {row.source}<span className="block truncate text-xs text-neutral-500">{row.region ?? "Unknown location"}</span>
              </span>
              <span className="col-span-3 min-w-0 truncate lg:col-span-1 lg:col-start-3 lg:row-start-1">
                {row.journey[0].path}
                <span className="block text-xs text-neutral-500">{row.pages} {row.pages === 1 ? "page" : "pages"}</span>
              </span>
              <span className="col-start-2 row-start-1 flex items-center justify-end gap-2 tabular-nums lg:col-start-4 lg:min-w-28">
                <Device size={16} aria-label={row.device} />{duration(row.duration)}
              </span>
              <ChevronDown size={16} className="col-start-3 row-start-1 group-open:rotate-180 lg:col-start-5" />
            </summary>
            <div className="mb-3 bg-neutral-50 p-4">
              <p className="mb-3 break-words text-xs text-neutral-600">{row.email ?? "Guest"} · {row.device} · Last active {dateFormat.format(new Date(row.latest))}</p>
              <ol className="space-y-2">
                {row.journey.map((step, index) => <li key={index} className="flex justify-between gap-2">
                  <span className="break-all"><span className="mr-3 text-neutral-500">{index + 1}.</span>{step.path}</span>
                  <span className="shrink-0 tabular-nums">{duration(step.duration)}</span>
                </li>)}
              </ol>
            </div>
          </details>;
        })}
      </div>
      <nav className="mt-5 flex items-center justify-end gap-4 text-sm">
        {page > 1 && <Link href={href(page-1)} aria-label="Previous page"><ChevronLeft size={18} /></Link>}
        Page {page} of {pages}
        {page < pages && <Link href={href(page+1)} aria-label="Next page"><ChevronRight size={18} /></Link>}
      </nav>
    </>}
  </main>;
}

function Filter({ label, options, active, prefix }: { label: string; options: string[][]; active: string; prefix: string }) {
  return <nav aria-label={label} className="flex border border-neutral-200">
    {options.map(([key, text]) => <Link key={key} href={prefix + key} prefetch={false}
      aria-current={active === key ? "page" : undefined}
      className="px-3 py-2 hover:bg-neutral-100 aria-current:bg-[#193631] aria-current:text-white">{text}</Link>)}
  </nav>;
}

function RankingList({ title, rows, total }: { title: string; rows: Ranking[]; total: number }) {
  return <section className="min-w-0">
    <h2 className="mb-4 font-serif text-xl">{title}</h2>
    <ul className="space-y-3 text-sm">
      {rows.map(({label, total: count}) => <li key={label}>
        <div className="mb-1 flex justify-between gap-2">
          <span className="truncate" title={label}>{label}</span>
          <span className="tabular-nums">{count}</span>
        </div>
        <div className="h-1 bg-neutral-100"><div className="h-1 bg-[#347365]" style={{ width: count / total * 100 + "%" }} /></div>
      </li>)}
    </ul>
  </section>;
}
