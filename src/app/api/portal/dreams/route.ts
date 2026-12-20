import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseDream } from "@/lib/dream-homes";

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: NextRequest) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return reply({}, 401);
  const db = createAdminClient();
  if (request.method === "GET") {
    const { data, error } = await db.from("dream_homes").select("id,subject,budget,alerts")
      .eq("user_id", user.id).order("updated_at", { ascending: false });
    return error ? reply({}, 503) : reply({ homes: data });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({}, 415);
  if (!await checkRateLimit({ scope: "dream-save", identifier: user.id, maxRequests: 30, windowSeconds: 60 }))
    return reply({}, 429);
  const body = await request.json().catch(() => null);
  if (request.method === "DELETE") {
    if (typeof body?.id !== "string") return reply({}, 400);
    const { error } = await db.from("dream_homes").delete().eq("user_id", user.id).eq("id", body.id);
    return error ? reply({}, 503) : reply({});
  }
  const dream = parseDream(body);
  if (!dream) return reply({}, 400);
  if (dream.alerts) {
    const { data, error } = await db.from("profiles").select("email,newsletter_verified_at,newsletter_paused")
      .eq("id", user.id).single();
    if (error || !data) return reply({}, 503);
    if (data.newsletter_paused || data.email.toLowerCase() !== user.email?.toLowerCase()) return reply({}, 403);
    if (!data.newsletter_verified_at) return reply({}, 409);
  }
  const { data, error } = await db.rpc("save_dream_home", { p_user: user.id, p_dream: dream });
  if (error || !data) return reply({}, 503);
  return reply({ home: { id: data, subject: dream.subject, alerts: dream.alerts, budget: dream.budget } });
}

export { handle as GET, handle as POST, handle as DELETE };
