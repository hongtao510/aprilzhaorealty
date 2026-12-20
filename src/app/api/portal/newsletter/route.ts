import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parsePreferences, preferenceColumns } from "@/lib/alert-preferences";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const input = await request.json().catch(() => null);
  const prefs = parsePreferences(input, true);
  if (!prefs) return NextResponse.json({ error: "Invalid preferences" }, { status: 400 });

  const admin = createAdminClient();
  // Changing filters never grants approval. New subscribers must complete email verification.
  const result = await admin.from("profiles").update({
    ...preferenceColumns(prefs),
    ...(input.locale === "zh" || input.locale === "en" ? { newsletter_locale: input.locale } : {}),
  }).eq("id", user.id).select("newsletter_approved,newsletter_paused").single();
  if (result.error) return NextResponse.json({ error: "Save failed" }, { status: 503 });
  return NextResponse.json({ ...prefs, ...result.data });
}
