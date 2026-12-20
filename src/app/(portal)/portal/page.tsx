import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NewsletterPreferences } from "./NewsletterPreferences";

export default async function PortalPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/portal");

  const { data: profile, error } = await supabase.from("profiles").select(
    "email, newsletter_cities, newsletter_approved, newsletter_paused, newsletter_locale, filter_property_types, filter_price_ranges, filter_sqft_ranges, filter_min_beds, filter_min_baths"
  ).eq("id", user.id).single();
  if (error) throw new Error("Could not load subscription preferences");

  return <NewsletterPreferences email={profile.email} approved={profile.newsletter_approved}
    paused={profile.newsletter_paused} locale={profile.newsletter_locale}
    initial={{
      cities: profile.newsletter_cities,
      filter_property_types: profile.filter_property_types,
      filter_price_ranges: profile.filter_price_ranges,
      filter_sqft_ranges: profile.filter_sqft_ranges,
      filter_min_beds: profile.filter_min_beds,
      filter_min_baths: profile.filter_min_baths,
    }} />;
}
