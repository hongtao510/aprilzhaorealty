import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, requestClientIp } from "@/lib/rate-limit";
import { freshSince, parseDream, rankHomes, references, type MarketHome } from "@/lib/dream-homes";

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  const input = await req.json().catch(() => null);
  if (!input || typeof input.address !== "string" || input.address.length > 180) return reply({}, 400);
  const street = input.address.trim();
  const number = street.match(/^(\d{1,8})\s+\S+/)?.[1];
  if (!number) return reply({},400);
  if (!await checkRateLimit({ scope: "dream-search", identifier: requestClientIp(req), maxRequests: 90, windowSeconds: 60 }))
    return reply({},429);

  if (input.action === "suggest") {
    const {data,error} = await createAdminClient().rpc("dream_home_addresses", { house_number: number });
    if (error) return reply({},503);
    return reply({ homes: references(street, data) });
  }
  const dream = parseDream(input);
  if (input.action !== "match" || !dream || dream.subject.address !== street) return reply({},400);
  const { subject, budget } = dream;
  const supabase = await createClient();
  const now = Date.now();
  const homes: MarketHome[] = [];
  for (;;) {
    let query = supabase.from("redfin_listings")
      .select("id,address,city,zip,price,sqft,lot_sqft,beds,baths,year_built,property_type,latitude,longitude,redfin_url,image_url,status,days_on_market,last_seen_at")
      .eq("status","active").gte("last_seen_at",freshSince(now)).order("id")
      .range(homes.length,homes.length + 499);
    if (budget) query = query.lte("price",budget);
    const { data,error } = await query;
    if (error) return reply({},503);
    homes.push(...data);
    if (data.length < 500) break;
  }
  return reply({ matches: rankHomes(subject, homes, budget ?? undefined, now) });
}
