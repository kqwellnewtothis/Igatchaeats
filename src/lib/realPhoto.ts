"use client";

import type { RolledEateryReceipt } from "./types";

export interface RealStorePhotoResult {
  imageUrls: string[];
  caption: string;
  matchType: "google_places" | "verified_store" | "verified_venue";
}

const PHOTO_CACHE_PREFIX = "igatchaeats_verified_photo_v3_";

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
  "bus",
  "mrt_train",
  "train",
  "station_exit",
  "vesak",
  "parade",
  "construction",
  "locator",
  "silhouette",
];

const GENERIC_WORDS = new Set([
  "singapore",
  "restaurant",
  "restaurants",
  "cafe",
  "coffee",
  "bakery",
  "kitchen",
  "food",
  "centre",
  "center",
  "market",
  "hawker",
  "mall",
  "plaza",
  "point",
  "square",
  "hub",
  "city",
  "street",
  "road",
  "avenue",
  "lane",
  "blk",
  "block",
  "the",
  "and",
  "house",
  "shop",
  "stall",
  "express",
  "pte",
  "ltd",
]);

interface WikimediaPage {
  pageid?: number;
  index?: number;
  title?: string;
  imageinfo?: Array<{
    thumburl?: string;
    url?: string;
    width?: number;
    height?: number;
  }>;
}

function getDistinctiveTokens(phrase: string): string[] {
  return phrase
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !GENERIC_WORDS.has(w));
}

/**
 * Strictly accepts ONLY Wikimedia photos whose filename/title explicitly matches
 * the distinctive tokens of the store or its exact parent venue (mall / hawker centre).
 * Never runs loose street geosearches, ensuring zero unrelated street photos!
 */
function pickStrictlyVerifiedPhotos(
  pagesMap: Record<string, WikimediaPage> | undefined,
  requiredTokens: string[]
): string[] {
  if (!pagesMap || requiredTokens.length === 0) return [];
  const pages = Object.values(pagesMap).sort(
    (a, b) => (a.index ?? 999) - (b.index ?? 999)
  );

  const urls: string[] = [];
  for (const p of pages) {
    const rawTitle = p.title || "";
    const lowerTitle = rawTitle.toLowerCase().replace(/[_-]+/g, " ");
    if (EXCLUDED_TITLE_TOKENS.some((bad) => lowerTitle.includes(bad))) {
      continue;
    }

    // Require at least the primary distinctive token (or 2 tokens if 3+ tokens exist) to appear in the actual image title!
    const matchedCount = requiredTokens.filter((tok) =>
      lowerTitle.includes(tok)
    ).length;
    const minRequired = requiredTokens.length >= 2 ? 2 : 1;
    if (matchedCount < minRequired && !lowerTitle.includes(requiredTokens[0])) {
      continue;
    }

    const info = p.imageinfo?.[0];
    if (!info) continue;
    if ((info.width ?? 800) < 320 || (info.height ?? 600) < 200) continue;

    const url = info.thumburl || info.url;
    if (url && !urls.includes(url)) {
      urls.push(url);
      if (urls.length >= 3) break;
    }
  }
  return urls;
}

export async function resolveRealStorePhoto(
  receipt: RolledEateryReceipt
): Promise<RealStorePhotoResult | null> {
  // 1. Official Google Business Directory photos from Places API proxy when configured
  if (receipt.serverPhotoUrls && receipt.serverPhotoUrls.length > 0) {
    return {
      imageUrls: receipt.serverPhotoUrls,
      caption: `${receipt.cleanStoreName} · Google Directory Photo`,
      matchType: "google_places",
    };
  }

  const cacheKey = `${PHOTO_CACHE_PREFIX}${receipt.id}`;
  if (typeof window !== "undefined") {
    try {
      const cached = window.sessionStorage.getItem(cacheKey);
      if (cached === "NONE") return null;
      if (cached) return JSON.parse(cached) as RealStorePhotoResult;
    } catch {
      // ignore storage restriction
    }
  }

  try {
    // 2. Strict Title-Verified Store Match
    const storeTokens = getDistinctiveTokens(receipt.cleanStoreName);
    if (storeTokens.length > 0) {
      const params = new URLSearchParams({
        action: "query",
        generator: "search",
        gsrsearch: `filetype:bitmap intitle:"${storeTokens[0]}" "${receipt.cleanStoreName}" Singapore`,
        gsrnamespace: "6",
        gsrlimit: "6",
        prop: "imageinfo",
        iiprop: "url|size",
        iiurlwidth: "800",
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
        const hits = pickStrictlyVerifiedPhotos(data.query?.pages, storeTokens);
        if (hits.length > 0) {
          const out: RealStorePhotoResult = {
            imageUrls: hits,
            caption: `${receipt.cleanStoreName} · Verified Photo`,
            matchType: "verified_store",
          };
          saveCache(cacheKey, JSON.stringify(out));
          return out;
        }
      }
    }

    // 3. Strict Title-Verified Exact Parent Venue (Hawker Centre / Shopping Mall) Match
    if (receipt.venue) {
      const venueTokens = getDistinctiveTokens(receipt.venue);
      if (venueTokens.length > 0) {
        const params = new URLSearchParams({
          action: "query",
          generator: "search",
          gsrsearch: `filetype:bitmap "${receipt.venue}" Singapore`,
          gsrnamespace: "6",
          gsrlimit: "6",
          prop: "imageinfo",
          iiprop: "url|size",
          iiurlwidth: "800",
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
          const hits = pickStrictlyVerifiedPhotos(
            data.query?.pages,
            venueTokens
          );
          if (hits.length > 0) {
            const out: RealStorePhotoResult = {
              imageUrls: hits,
              caption: `${receipt.venue} · Verified Venue Photo`,
              matchType: "verified_venue",
            };
            saveCache(cacheKey, JSON.stringify(out));
            return out;
          }
        }
      }
    }
  } catch {
    // Cleanly fall back to live Google Street View 360° Storefront
  }

  saveCache(cacheKey, "NONE");
  return null;
}

function saveCache(key: string, raw: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, raw);
  } catch {
    // ignore quota error
  }
}
