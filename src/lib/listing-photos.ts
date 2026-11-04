/** Public listing photos; property HTML can be replaced by a Redfin WAF challenge. */
export interface PhotoListing {
  id: string;
  redfin_url: string;
  mls_number: string | null;
}

type Fetch = typeof fetch;

export function mlsPhotoCandidates(mlsNumber: string | null): string[] {
  // ML identifies MLSListings (Redfin source 8). Do not guess the source for
  // other MLS systems, whose numeric listing identifiers can overlap.
  const mls = mlsNumber?.trim().toUpperCase();
  if (!mls || !/^ML\d{8}$/.test(mls)) return [];
  const base = "https://ssl.cdn-redfin.com/photo/8";
  const bucket = mls.slice(-3);
  return [
    base + "/bigphoto/" + bucket + "/" + mls + "_0.jpg",
    base + "/mbphoto/" + bucket + "/genMid." + mls + "_0.jpg",
  ];
}

export async function isPublicListingPhoto(
  url: string,
  signal: AbortSignal,
  fetcher: Fetch = fetch,
): Promise<boolean> {
  try {
    const parsed = new URL(url);
    if (parsed.origin !== "https://ssl.cdn-redfin.com" || !parsed.pathname.startsWith("/photo/")) {
      return false;
    }
    const response = await fetcher(url, { method: "HEAD", redirect: "error", signal });
    // A 202 challenge is not an image, despite response.ok being true.
    return response.status === 200
      && /^image\/(jpeg|png|webp|gif|avif)(?:;|$)/i.test(response.headers.get("content-type") ?? "")
      && response.headers.get("content-length") !== "0";
  } catch {
    return false;
  }
}

export async function resolveListingPhoto(
  listing: PhotoListing,
  signal: AbortSignal,
  fetcher: Fetch = fetch,
): Promise<string | null> {
  // The public CDN needs no cookies, session, or Referer, so email proxies
  // can fetch the same image. Only save a candidate after verifying it.
  for (const candidate of mlsPhotoCandidates(listing.mls_number)) {
    if (await isPublicListingPhoto(candidate, signal, fetcher)) return candidate;
    if (signal.aborted) return null;
  }

  // Retain HTML discovery for other MLS sources. All network work shares
  // the per-listing deadline; blocked pages are retried on the next run.
  try {
    const url = new URL(listing.redfin_url);
    if (url.origin !== "https://www.redfin.com") return null;
    const response = await fetcher(url, {
      redirect: "error",
      signal,
      headers: { "User-Agent": "Mozilla/5.0", Referer: "https://www.redfin.com/" },
    });
    if (response.status !== 200) return null;
    const html = (await response.text()).replace(/\\\//g, "/");
    const match = html.match(/https:\/\/ssl\.cdn-redfin\.com\/photo\/[^"'<> \s]*?(?:bigphoto|mbpaddedwide|mbphoto)[^"'<> \s]*?\.(?:jpg|webp)/);
    if (match && await isPublicListingPhoto(match[0], signal, fetcher)) return match[0];
  } catch {
    // The caller counts this failure rather than silently treating it as saved.
  }
  return null;
}

export async function fillMissingListingPhotos(
  listings: PhotoListing[],
  options: {
    save: (listing: PhotoListing, imageUrl: string, signal: AbortSignal) => Promise<void>;
    log: (message: string) => void;
    resolve?: typeof resolveListingPhoto;
    budgetMs?: number;
  },
) {
  const deadline = Date.now() + (options.budgetMs ?? 12_000);
  const resolve = options.resolve ?? resolveListingPhoto;
  let cursor = 0;
  let saved = 0;
  let failed = 0;

  // Bounded parallelism and time leave room for email delivery in the 60s cron.
  await Promise.all(Array.from({ length: Math.min(4, listings.length) }, async () => {
    while (cursor < listings.length && Date.now() < deadline) {
      const listing = listings[cursor++];
      const signal = AbortSignal.timeout(Math.max(1, Math.min(3_000, deadline - Date.now())));
      try {
        const imageUrl = await resolve(listing, signal);
        if (!imageUrl) {
          failed++;
          continue;
        }
        await options.save(listing, imageUrl, signal);
        saved++;
      } catch (error) {
        failed++;
        options.log("Photo save failed for " + listing.id + ": " + (error instanceof Error ? error.message : String(error)));
      }
    }
  }));

  const result = { saved, failed, deferred: listings.length - cursor };
  options.log("Listing photos: " + saved + " saved, " + failed + " unavailable, " + result.deferred + " deferred (retry next run)");
  return result;
}
