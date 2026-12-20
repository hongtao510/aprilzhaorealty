import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleUnsubscribe(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const zh = request.nextUrl.searchParams.get("lang") === "zh";
  const tokenValid = !!token && UUID_RE.test(token);
  let failed = false;

  if (tokenValid) {
    const supabase = createAdminClient();
    // Idempotent: set to empty array regardless of current state
    const { error } = await supabase
      .from("profiles")
      .update({ newsletter_cities: [] })
      .eq("unsubscribe_token", token);
    failed = !!error;
  }

  // Always render the same page so token existence isn't leaked
  const heading = failed ? (zh ? "退订未完成" : "Could not unsubscribe")
    : (zh ? "已退订房源邮件" : "You've been unsubscribed");
  const html = `<!doctype html>
<html lang="${zh ? "zh-CN" : "en"}">
<head>
<meta charset="utf-8" />
<title>${heading} | April Zhao Realty</title>
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  body { margin:0; padding:0; background:#f5f5f0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif; }
  .wrap { max-width:560px; margin:80px auto; background:#fff; padding:56px 32px; text-align:center; border-top:3px solid #d4a012; }
  h1 { font-family: "Playfair Display", Georgia, serif; font-size:28px; color:#1a1a1a; margin:0 0 12px; font-weight:500; }
  p { color:#666; font-size:15px; line-height:1.6; margin:0 0 16px; }
  a { color:#d4a012; text-decoration:underline; }
  .eyebrow { font-size:11px; letter-spacing:3px; color:#d4a012; text-transform:uppercase; margin-bottom:8px; }
</style>
</head>
<body>
  <div class="wrap">
    <p class="eyebrow">April Zhao Realty</p>
    <h1>${heading}</h1>
    <p>${failed ? (zh ? "请稍后重试。" : "Please try again later.")
      : (zh ? "您将不再收到新房源提醒。" : "You'll no longer receive new-listing emails from us.")}</p>
    <p><a href="${zh ? "/zh/portal" : "/portal"}">${zh ? "管理订阅" : "Manage preferences"}</a></p>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: failed ? 503 : 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function GET(request: NextRequest) {
  return handleUnsubscribe(request);
}

// RFC 8058 One-Click unsubscribe — Gmail/Apple Mail POST here
export async function POST(request: NextRequest) {
  return handleUnsubscribe(request);
}
