import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { UsersTable, type UserRow } from "./UsersTable";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/admin/users");

  const { data: me } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (me?.role !== "admin") redirect("/portal");

  const admin = createAdminClient();

  const requested = Number((await searchParams).page);
  const count = () => admin.from("profiles").select("id", { count: "exact", head: true });
  const stats = await Promise.all([
    count(),
    count().neq("newsletter_cities", "{}").eq("newsletter_approved", false).eq("newsletter_paused", false),
    count().neq("newsletter_cities", "{}").eq("newsletter_approved", true).eq("newsletter_paused", false),
    count().eq("role", "admin"),
  ]);
  if (stats.some(s => s.error)) throw new Error("Could not load user totals");
  const [total, pending, subscribed, admins] = stats.map(s => s.count ?? 0);
  const pages = Math.max(1, Math.ceil(total / 50));
  const page = Number.isInteger(requested) && requested > 0 ? Math.min(pages, requested) : 1;
  const result = await admin.rpc("newsletter_user_directory", { page_number: page });
  if (result.error) throw new Error("Could not load user directory");
  const rows: UserRow[] = result.data;

  return (
    <div className="max-w-6xl mx-auto">
      <p className="text-[#d4a012] text-xs uppercase tracking-[0.3em] mb-2">
        Admin
      </p>
      <h1 className="font-serif text-4xl text-neutral-900 mb-2">Users</h1>
      <div className="w-16 h-0.5 bg-[#d4a012] mb-8" />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <Stat label="Total accounts" value={total} />
        <Stat label="Awaiting verification" value={pending} highlight={pending > 0} />
        <Stat label="Active subscribers" value={subscribed} />
        <Stat label="Admins" value={admins} />
      </div>

      <UsersTable key={page} rows={rows} />
      <nav className="mt-6 flex items-center justify-between gap-4 text-sm">
        {page > 1 ? <Link href={`?page=${page - 1}`} className="underline">Previous</Link> : <span />}
        Page {page} of {pages}
        {page < pages ? <Link href={`?page=${page + 1}`} className="underline">Next</Link> : <span />}
      </nav>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`p-6 border ${highlight ? "bg-[#fdf6e3] border-[#d4a012]" : "bg-neutral-50 border-neutral-200"}`}>
      <p className="text-xs uppercase tracking-wider text-neutral-500 mb-2">{label}</p>
      <p className={`font-serif text-3xl ${highlight ? "text-[#d4a012]" : "text-neutral-900"}`}>{value}</p>
    </div>
  );
}
