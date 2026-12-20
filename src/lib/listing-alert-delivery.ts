import { rankHomes, type DreamInput, type MarketHome } from "./dream-homes";
import { createHash } from "node:crypto";
import { Resend } from "resend";
import type { createAdminClient } from "./supabase/admin";
import type { Preferences } from "./alert-preferences";
import { buildSubscriberDigestHtml, type DigestListing, type DigestRecipient } from "./email-templates";
import { PRICE_RANGE_BUCKETS, SQFT_RANGE_BUCKETS, valueInAnyRange } from "./filter-ranges";

type Subscriber = DigestRecipient & Omit<Preferences, "cities"> & {
  id: string;
  newsletter_cities: string[];
  newsletter_approved: boolean;
  newsletter_paused: boolean;
  newsletter_locale: string;
  dreams?: (Pick<DreamInput, "subject" | "budget"> & { updated_at: string })[] | null;
};

type Item = {
  queue_id: number;
  queued_at: string;
  listing: DigestListing & MarketHome;
};

type PageRow = { subscriber: Subscriber; items: Item[] };

function matches(user: Subscriber, home: Item["listing"]) {
  return user.newsletter_approved && !user.newsletter_paused && home.status === "active" &&
    user.newsletter_cities.includes(home.city) &&
    (!user.filter_property_types.length || (!!home.property_type && user.filter_property_types.includes(home.property_type))) &&
    valueInAnyRange(home.price, user.filter_price_ranges, PRICE_RANGE_BUCKETS) &&
    valueInAnyRange(home.sqft, user.filter_sqft_ranges, SQFT_RANGE_BUCKETS) &&
    (user.filter_min_beds == null || (home.beds != null && home.beds >= user.filter_min_beds)) &&
    (user.filter_min_baths == null || (home.baths != null && home.baths >= user.filter_min_baths));
}

function matchesDream(user: Subscriber, item: Item) {
  if (user.newsletter_paused) return false;
  return user.dreams?.some(dream => {
    if (Date.parse(dream.updated_at) > Date.parse(item.queued_at)) return false;
    const [match] = rankHomes(dream.subject, [item.listing], dream.budget ?? undefined);
    return match && match.score >= 70;
  });
}

function message(user: Subscriber, items: Item[], dream: boolean) {
  const zh = user.newsletter_locale === "zh";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.aprilzhaohome.com";
  const unsubscribeUrl = `${siteUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(user.unsubscribe_token)}`;
  return {
    from: "April Zhao Realty <noreply@aprilzhaohome.com>",
    to: [user.email],
    subject: zh ? `${items.length} 套新房源符合您的条件` : dream ? "New listings matching your alerts" : `${items.length} new listing${items.length !== 1 ? "s" : ""} in your cities`,
    html: buildSubscriberDigestHtml(user, items.map(i => i.listing), siteUrl, zh, new Date(items.at(-1)!.queued_at), dream),
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

// Snapshot the queue one page at a time. Only acknowledge explicit provider
// successes or listings that no longer match the current subscription.
export async function sendSubscriberDigests(db: ReturnType<typeof createAdminClient>, log: (text: string) => void) {
  const cutoff = new Date(Date.now() - 72 * 3600_000).toISOString();
  const cleanup = await db.from("pending_listing_alerts").delete().lt("queued_at", cutoff);
  if (cleanup.error) throw new Error("Could not expire stale alerts");

  let cursor: string | null = null;
  let accepted = 0;
  let attempted = 0;
  for (;;) {
    const result = await db.rpc("pending_alert_page", { after_user: cursor });
    if (result.error) throw new Error("Could not read queued alerts");
    const page = result.data as PageRow[];
    if (page.length === 0) break;
    const done: number[] = [];
    const batch = page.flatMap(({ subscriber, items }) => {
      let dream = false;
      const selected = items.filter(item => {
        if (matchesDream(subscriber, item)) {
          dream = true;
          return true;
        }
        if (matches(subscriber, item.listing)) return true;
        done.push(item.queue_id);
        return false;
      });
      if (!selected.length) return [];
      return [{ ids: selected.map(i => i.queue_id), email: message(subscriber, selected, dream) }];
    });

    if (batch.length) {
      attempted += batch.length;
      const resend = new Resend(process.env.RESEND_API_KEY);
      const idempotencyKey = "listing-alerts/" + createHash("sha256").update(JSON.stringify(batch)).digest("hex");
      try {
        const sent = await resend.batch.send(batch.map(row => row.email), { idempotencyKey, batchValidation: "permissive" });
        if (sent.error) throw new Error();
        const failed = new Set((sent.data.errors ?? []).map(e => e.index));
        const successes = batch.filter((_, idx) => !failed.has(idx));
        if (sent.data.data.length !== successes.length || sent.data.data.some(item => !item.id)) throw new Error();
        for (const row of successes) done.push(...row.ids);
        accepted += successes.length;
      } catch {
        log("Batch not acknowledged; keeping it for retry");
      }
    }
    for (let offset = 0; offset < done.length; offset += 300) {
      const ack = await db.from("pending_listing_alerts").delete().in("id", done.slice(offset, offset + 300));
      if (ack.error) throw new Error("Could not acknowledge queued alerts");
    }
    if (page.length < 100) break;
    cursor = page[page.length - 1].subscriber.id;
  }

  log(`Provider accepted ${accepted} of ${attempted} subscriber emails`);
  if (accepted !== attempted) throw new Error("Unsent alerts queued for retry");
}
