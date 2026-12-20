import { parseDream } from "@/lib/dream-homes";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { isEmailAddress } from "@/lib/email-address";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@supabase/ssr";
import { checkRateLimit, requestClientIp } from "@/lib/rate-limit";
import { parsePreferences } from "@/lib/alert-preferences";
import { emailLinkMessage, issueToken, tokenDigest } from "@/lib/email-links";

function reply(status: number, body: object = {}) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply(415);
  const input = await request.json().catch(() => null);
  if (!input || !["dream", "subscribe", "login", "preview", "confirm"].includes(input.action)) return reply(400);
  const issuing = input.action === "dream" || input.action === "subscribe" || input.action === "login";
  try {
    if (!await checkRateLimit({
      scope: issuing ? "link-request" : "link-verify", identifier: requestClientIp(request),
      maxRequests: issuing ? 15 : 120, windowSeconds: 3600,
    })) return reply(429);

    const admin = createAdminClient();
    if (issuing) {
      const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
      const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
      const zh = input.locale === "zh";
      const subscribe = input.action === "subscribe";
      const dream = input.action === "dream" ? parseDream(input.dream) : null;
      if (input.action === "dream" && (!dream || input.consent !== true)) return reply(400);
      const prefs = subscribe ? parsePreferences(input.preferences) : null;
      if (!isEmailAddress(email)) return reply(400, { error: "invalid_email" });
      if (fullName.length > 100 ||
        (subscribe && (!prefs || input.consent !== true))) return reply(400);
      if (!await checkRateLimit({ scope: "link-cooldown", identifier: email, maxRequests: 1, windowSeconds: 60 }) ||
        !await checkRateLimit({ scope: "link-email", identifier: email, maxRequests: 5, windowSeconds: 3600 })) return reply(429);
      if (!process.env.RESEND_API_KEY) return reply(503);
      if (!subscribe && !dream) {
        const account = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
        if (account.error) return reply(503);
        if (!account.data) return reply(200);
      }

      const token = issueToken();
      const digest = tokenDigest(token);
      const saved = await admin.from("email_link_requests").insert({
        token_digest: digest, email, full_name: subscribe ? fullName || null : null,
        preferences: prefs, dream, locale: zh ? "zh" : "en",
      });
      if (saved.error) return reply(503);
      const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://www.aprilzhaohome.com";
      const resend = new Resend(process.env.RESEND_API_KEY);
      const sent = await resend.emails.send({
        from: "April Zhao Realty <noreply@aprilzhaohome.com>",
        to: [email], ...emailLinkMessage(origin, token, prefs, zh, !!dream),
      });
      if (sent.error || !sent.data?.id) {
        await admin.from("email_link_requests").delete().eq("token_digest", digest);
        console.error("Email link not accepted", sent.error?.name);
        return reply(503);
      }
      return reply(200);
    }

    if (typeof input.token !== "string" || !/^[a-f0-9]{64}$/.test(input.token)) return reply(410);
    const digest = tokenDigest(input.token);
    const now = new Date().toISOString();
    const result = await admin.from("email_link_requests").select("email,preferences,dream")
      .eq("token_digest", digest).gt("expires_at", now).maybeSingle();
    if (result.error) return reply(503);
    const pending = result.data;
    if (!pending) return reply(410);
    const prefs = parsePreferences(pending.preferences);
    const dream = parseDream(pending.dream);
    if (pending.dream && !dream) return reply(410);
    if (pending.preferences && !prefs) return reply(410);
    if (input.action === "preview") return reply(200, { email: pending.email, preferences: prefs, dream });

    // Only after the mailbox owner confirms, create or sign in the Supabase account.
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: pending.email });
    if (link.error || !link.data.properties?.hashed_token) return reply(503);
    // Stage the session on a private response until the one-use database transaction succeeds.
    const session = new NextResponse();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: values => values.forEach(({ name, value, options }) => session.cookies.set(name, value, options)),
      } },
    );
    const { data, error } = await supabase.auth.verifyOtp({
      type: "email", token_hash: link.data.properties.hashed_token,
    });
    if (error || !data.session || !data.user || data.user.email?.toLowerCase() !== pending.email) return reply(503);
    const finished = await admin.rpc(dream ? "finish_dream_link" : "finish_email_link", {
      p_digest: digest, p_user: data.user.id, p_email: pending.email,
    });
    if (finished.error) return reply(503);
    if (finished.data === "expired") return reply(410);
    const destinations: Record<string, string> = {
      admin: "/admin", portal: "/portal", paused: "/portal?status=paused", subscribed: "/portal/listings?welcome=1",
    };
    const destination = dream && finished.data ? "/portal/similar?saved=" + encodeURIComponent(finished.data) : destinations[finished.data];
    if (!destination) return reply(503);
    const response = reply(200, { destination });
    for (const cookie of session.cookies.getAll()) response.cookies.set(cookie);
    return response;
  } catch {
    console.error("Email link operation failed", input.action);
    return reply(503);
  }
}
