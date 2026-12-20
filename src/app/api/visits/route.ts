import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, requestClientIp } from "@/lib/rate-limit";
import { sourceName, trackable, visitRegion } from "@/lib/visits";

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export async function POST(request: NextRequest) {
  const headers = request.headers;
  const agent = headers.get("user-agent") ?? "";
  if (headers.get("sec-fetch-site") !== "same-origin" ||
      !headers.get("content-type")?.startsWith("application/json") ||
      Number(headers.get("content-length")) > 2048) return new Response(null, { status: 400 });
  if (headers.get("sec-gpc") === "1" || headers.get("dnt") === "1" ||
      /bot\b|crawler|spider|preview|lighthouse|slurp|monitoring/i.test(agent))
    return new Response(null, { status: 204 });

  const event = await request.json().catch(() => null);
  if (!event || !trackable(event.path) ||
      ![event.view, event.visit].every(v => typeof v === "string" && uuid.test(v)) ||
      !Number.isInteger(event.number) || event.number < 1 || event.number > 10000 ||
      !Number.isInteger(event.ms) || event.ms < 0 || event.ms > 86400000)
    return new Response(null, { status: 400 });
  if (!await checkRateLimit({ scope: "visit", identifier: requestClientIp(request), maxRequests: 120, windowSeconds: 60 }))
    return new Response(null, { status: 429 });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  const { error } = await createAdminClient().rpc("record_visit_view", {
    p_view: event.view, p_visit: event.visit, p_user: user?.id ?? null,
    p_number: event.number, p_path: event.path, p_ms: event.ms,
    p_source: sourceName(event.host, event.campaign, request.nextUrl.hostname),
    p_region: visitRegion(headers),
    p_device: /ipad|tablet/i.test(agent) ? "Tablet" : /mobile|android|iphone/i.test(agent) ? "Mobile" : "Desktop",
  });
  return new Response(null, { status: error ? 503 : 204 });
}
