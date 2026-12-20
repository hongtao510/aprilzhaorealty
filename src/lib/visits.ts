import { englishPath } from "./language";

export const optOutKey = "april:visits:disabled";
export const visitKey = "april:visit";
export const idleLimit = 60000;
export const visitTimeout = 30 * 60000;

export function trackable(path: unknown): path is string {
  if (typeof path !== "string") return false;
  const page = englishPath(path);
  return ["/", "/about", "/contact", "/testimonials", "/listings", "/dream-home", "/signup",
    "/portal", "/portal/listings", "/portal/similar", "/portal/search", "/portal/saved-homes"].includes(page)
    || /^\/listings\/\d{1,8}$/.test(page);
}

const channels = ["google", "bing", "facebook", "instagram", "wechat", "linkedin", "youtube",
  "xiaohongshu", "rednote", "nextdoor", "email", "newsletter", "qr", "zillow", "redfin", "tiktok", "realtor"];

export function sourceName(host: unknown, campaign: unknown, ownHost: string) {
  const channel = typeof campaign === "string" ? campaign.toLowerCase() : "";
  if (channels.includes(channel)) return channel;
  if (typeof host !== "string" || host.length > 120 || !/^(?:[a-z0-9-]+\.)+[a-z]{2,24}$/i.test(host)) return "Direct / unknown";
  const domain = host.toLowerCase().replace(/^www\./, "");
  if (domain === ownHost.replace(/^www\./, "") || domain === "aprilzhaohome.com") return "Direct / unknown";
  return domain;
}

export function visitRegion(headers: Headers) {
  const country = headers.get("x-vercel-ip-country");
  const state = headers.get("x-vercel-ip-country-region");
  if (!country || !/^[A-Z]{2}$/.test(country)) return null;
  let city = "";
  try {
    city = decodeURIComponent(headers.get("x-vercel-ip-city") ?? "");
  } catch { /* Fall back to region. */ }
  return [/^[\p{L}\p{M} .'-]{1,64}$/u.test(city) && city, state && /^[A-Z0-9]{1,4}$/.test(state) && state, country]
    .filter(Boolean).join(", ");
}

export function activeDelta(last: number, now: number, lastInput: number) {
  return Math.max(0, Math.min(now, lastInput + idleLimit) - last);
}

export function duration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 1) return "<1s";
  return [seconds >= 3600 && Math.floor(seconds / 3600) + "h", seconds >= 60 && Math.floor(seconds / 60 % 60) + "m",
    seconds % 60 + "s"].filter(Boolean).join(" ");
}
