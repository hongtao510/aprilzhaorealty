import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, requestClientIp } from "@/lib/rate-limit";
import { parsePreferences, preferenceColumns } from "@/lib/alert-preferences";
import { emailLinkMessage, issueToken, tokenDigest } from "@/lib/email-links";

function reply(status: number, body: object = {}) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply(415);
  const input = await request.json().catch(() => null);
  if (!input || !["subscribe", "login", "preview", "confirm"].includes(input.action)) return reply(400);
  const issuing = input.action === "subscribe" || input.action === "login";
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
      const prefs = subscribe ? parsePreferences(input.preferences) : null;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || fullName.length > 100 ||
        (subscribe && (!prefs || input.consent !== true))) return reply(400);
      if (!await checkRateLimit({ scope: "link-cooldown", identifier: email, maxRequests: 1, windowSeconds: 60 }) ||
        !await checkRateLimit({ scope: "link-email", identifier: email, maxRequests: 5, windowSeconds: 3600 })) return reply(429);
      if (!process.env.RESEND_API_KEY) return reply(503);
      if (!subscribe) {
        const account = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
        if (account.error) return reply(503);
        if (!account.data) return reply(200);
      }

      const token = issueToken();
      const digest = tokenDigest(token);
      const saved = await admin.from("email_link_requests").insert({
        token_digest: digest, email, full_name: subscribe ? fullName || null : null,
        preferences: prefs, locale: zh ? "zh" : "en",
      });
      if (saved.error) return reply(503);
      const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://www.aprilzhaohome.com";
      const resend = new Resend(process.env.RESEND_API_KEY);
      const sent = await resend.emails.send({
        from: "April Zhao Realty <noreply@aprilzhaohome.com>",
        to: [email], ...emailLinkMessage(origin, token, prefs, zh),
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
    const fields = "email, full_name, preferences, locale";
    // The conditional delete is atomic. Two concurrent clicks cannot both sign in.
    const result = input.action === "preview"
      ? await admin.from("email_link_requests").select(fields).eq("token_digest", digest).gt("expires_at", now).maybeSingle()
      : await admin.from("email_link_requests").delete().eq("token_digest", digest).gt("expires_at", now).select(fields).maybeSingle();
    if (result.error) return reply(503);
    const pending = result.data;
    if (!pending) return reply(410);
    const prefs = parsePreferences(pending.preferences);
    if (pending.preferences && !prefs) return reply(410);
    if (input.action === "preview") return reply(200, { email: pending.email, preferences: prefs });

    // Only after the mailbox owner confirms, create or sign in the Supabase account.
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: pending.email });
    if (link.error || !link.data.properties?.hashed_token) return reply(503);
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      type: "email", token_hash: link.data.properties.hashed_token,
    });
    if (error || !data.session || !data.user || data.user.email?.toLowerCase() !== pending.email) return reply(503);
    const user = data.user;
    const profile = await admin.from("profiles").select("role,full_name,email,newsletter_paused")
      .eq("id", user.id).single();
    if (profile.error || profile.data.email.toLowerCase() !== pending.email) return reply(503);
    if (!prefs) return reply(200, { destination: profile.data.role === "admin" ? "/admin" : "/portal" });
    if (profile.data.newsletter_paused) return reply(200, { destination: "/portal?status=paused" });

    const updated = await admin.from("profiles").update({
      ...preferenceColumns(prefs),
      ...(!profile.data.full_name && pending.full_name ? { full_name: pending.full_name } : {}),
      newsletter_approved: true, newsletter_verified_at: now, newsletter_locale: pending.locale,
    }).eq("id", user.id).eq("newsletter_paused", false).select("id").single();
    if (updated.error) return reply(503);
    return reply(200, { destination: "/portal/listings?welcome=1" });
  } catch {
    console.error("Email link operation failed", input.action);
    return reply(503);
  }
}
