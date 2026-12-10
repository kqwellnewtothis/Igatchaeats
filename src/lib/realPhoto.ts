"use client";

import type { RolledEateryReceipt } from "./types";

export interface RealStorePhotoResult {
  imageUrl: string;
  caption: string;
  attributionUrl: string;
  matchType: "google_places" | "store_match" | "venue_match" | "street_nearby";
}

const PHOTO_CACHE_PREFIX = "igatchaeats_realphoto_v2_";

const EXCLUDED_TITLE_TOKENS = [
  ".svg",
  ".pdf",
  ".ogg",
  ".webm",
  ".tif",
  "map",
  "logo",
  "icon",
  "diagram",
  "flag",
  "coat_of_arms",
  "symbol",
  "chart",
  "graph",
  "bus_stop_pole",
  "mrt_map",
  "route_diagram",
  "locator",
  "silhouette",
  "stamp",
  "signature",
];

interface WikimediaPage {
  pageid?: number;
  index?: number;
  title?: string;
  imageinfo?: Array<{
    thumburl?: string;
    url?: string;
    descriptionurl?: string;
    width?: number;
    height?: number;
  }>;
}

function extractBestPhotoFromPages(
  pagesMap?: Record<string, WikimediaPage>
): { imageUrl: string; title: string; pageUrl: string } | null {
  if (!pagesMap) return null;
  const pages = Object.values(pagesMap).sort(
    (a, b) => (a.index ?? 999) - (b.index ?? 999)
  );

  for (const p of pages) {
    const rawTitle = p.title || "";
    const lower = rawTitle.toLowerCase();
    if (EXCLUDED_TITLE_TOKENS.some((bad) => lower.includes(bad))) {
      continue;
    }
    const info = p.imageinfo?.[0];
    if (!info) continue;
    if ((info.width ?? 800) < 280 || (info.height ?? 600) < 180) {
      continue;
    }
    const imageUrl = info.thumburl || info.url;
    if (!imageUrl) continue;

    const cleanTitle = rawTitle
      .replace(/^File:/i, "")
      .replace(/\.[a-z0-9]{3,4}$/i, "")
      .replace(/[_-]+/g, " ")
      .trim();

    return {
      imageUrl,
      title: cleanTitle,
      pageUrl:
        info.descriptionurl ||
        `https://commons.wikimedia.org/wiki/${encodeURIComponent(rawTitle)}`,
    };
  }

  return null;
}

/**
 * Fetches an authentic, non-AI real-world photograph of the Singapore store,
 * its hawker centre / shopping mall building, or immediate street corner.
 */
export async function resolveRealStorePhoto(
  receipt: RolledEateryReceipt
): Promise<RealStorePhotoResult | null> {
  // 1. Official Google Maps Places API server-proxied store photo if available
  if (receipt.serverPhotoUrl) {
    return {
      imageUrl: receipt.serverPhotoUrl,
      caption: `${receipt.cleanStoreName} · Google Maps Photo`,
      attributionUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${receipt.name} ${receipt.address}`
      )}`,
      matchType: "google_places",
    };
  }

  const cacheKey = `${PHOTO_CACHE_PREFIX}${receipt.id}`;
  if (typeof window !== "undefined") {
    try {
      const cached = window.sessionStorage.getItem(cacheKey);
      if (cached) {
        return JSON.parse(cached) as RealStorePhotoResult;
      }
    } catch {
      // ignore storage restriction
    }
  }

  try {
    // Step A: Search exact store name or parent hawker centre / mall in Singapore
    const storeQuery = `"${receipt.cleanStoreName}" Singapore`;
    const venueQuery =
      receipt.venue &&
      receipt.venue.toLowerCase() !== receipt.cleanStoreName.toLowerCase()
        ? `"${receipt.venue}" Singapore`
        : "";

    const searchQueries: Array<{
      q: string;
      type: "store_match" | "venue_match";
    }> = [{ q: storeQuery, type: "store_match" }];
    if (venueQuery) {
      searchQueries.push({ q: venueQuery, type: "venue_match" });
    }

    for (const item of searchQueries) {
      const params = new URLSearchParams({
        action: "query",
        generator: "search",
        gsrsearch: `filetype:bitmap ${item.q}`,
        gsrnamespace: "6",
        gsrlimit: "5",
        prop: "imageinfo",
        iiprop: "url|size",
        iiurlwidth: "760",
        format: "json",
        origin: "*",
      });

      const res = await fetch(
        `https://commons.wikimedia.org/w/api.php?${params.toString()}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          query?: { pages?: Record<string, WikimediaPage> };
        };
        const hit = extractBestPhotoFromPages(data.query?.pages);
        if (hit) {
          const result: RealStorePhotoResult = {
            imageUrl: hit.imageUrl,
            caption:
              item.type === "store_match"
                ? `${receipt.cleanStoreName} (Actual Photo)`
                : `${receipt.venue} (Actual Venue Photo)`,
            attributionUrl: hit.pageUrl,
            matchType: item.type,
          };
          saveCache(cacheKey, result);
          return result;
        }
      }
    }

    // Step B: Exact GPS Coordinate Geosearch around the store's Singapore building
    for (const radius of ["450", "1100"]) {
      const geoParams = new URLSearchParams({
        action: "query",
        generator: "geosearch",
        ggscoord: `${receipt.lat}|${receipt.lng}`,
        ggsradius: radius,
        ggsnamespace: "6",
        ggslimit: "6",
        prop: "imageinfo",
        iiprop: "url|size",
        iiurlwidth: "760",
        format: "json",
        origin: "*",
      });

      const geoRes = await fetch(
        `https://commons.wikimedia.org/w/api.php?${geoParams.toString()}`
      );
      if (geoRes.ok) {
        const geoData = (await geoRes.json()) as {
          query?: { pages?: Record<string, WikimediaPage> };
        };
        const hit = extractBestPhotoFromPages(geoData.query?.pages);
        if (hit) {
          const result: RealStorePhotoResult = {
            imageUrl: hit.imageUrl,
            caption: `${hit.title} (${receipt.area})`,
            attributionUrl: hit.pageUrl,
            matchType: "street_nearby",
          };
          saveCache(cacheKey, result);
          return result;
        }
      }
    }
  } catch {
    // Network restricted — caller cleanly shows live Google Maps Store Pin view
  }

  return null;
}

function saveCache(key: string, val: RealStorePhotoResult) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore quota error
  }
}
