"use client";

import type { RolledEateryReceipt } from "./types";

export interface RealStorePhotoResult {
  imageUrls: string[];
  caption: string;
  matchType: "google_places";
}

const PHOTO_CACHE_PREFIX = "igatchaeats_verified_photo_v4_";

const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

/**
 * Resolves ONLY real Google Places photos for a rolled stall.
 *
 * 1. If the server already attached official Google Places photo proxy URLs
 *    (`serverPhotoUrls`, from a live-enriched roll), return them directly.
 * 2. Otherwise, for an offline dataset roll while a key is configured, ask the
 *    server-side resolver (`/api/place-photos`) to match the exact stall by
 *    name + coordinates and hand back `/api/photo` proxy URLs. The Google Maps
 *    API key never reaches the client.
 *
 * There is no generic or neighborhood fallback image: if no real Google photo
 * exists, this returns null and the caller renders an honest empty state.
 */
export async function resolveRealStorePhoto(
  receipt: RolledEateryReceipt
): Promise<RealStorePhotoResult | null> {
  // 1. Official Google Places photos already attached by the gacha route.
  if (receipt.serverPhotoUrls && receipt.serverPhotoUrls.length > 0) {
    return {
      imageUrls: receipt.serverPhotoUrls,
      caption: `${receipt.cleanStoreName} · Google Maps Photo`,
      matchType: "google_places",
    };
  }

  // Static export (GitHub Pages) has no API routes; render the honest empty
  // state instead of attempting a resolver call.
  if (IS_STATIC_EXPORT) {
    return null;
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

  // 2. Server-side resolve the exact Google Places photos for an offline roll.
  try {
    const params = new URLSearchParams({
      name: `${receipt.cleanStoreName} ${receipt.address}`,
      lat: String(receipt.lat),
      lng: String(receipt.lng),
    });
    const res = await fetch(`/api/place-photos?${params.toString()}`);
    if (res.ok) {
      const data = (await res.json()) as { photoUrls?: string[] };
      const photoUrls = data.photoUrls || [];
      if (photoUrls.length > 0) {
        const out: RealStorePhotoResult = {
          imageUrls: photoUrls,
          caption: `${receipt.cleanStoreName} · Google Maps Photo`,
          matchType: "google_places",
        };
        saveCache(cacheKey, JSON.stringify(out));
        return out;
      }
    }
    // A 404 means no key configured (demo mode); any other non-ok or empty
    // result means the stall has no real Google photo — fall through to NONE.
  } catch {
    // Network / resolver failure — render the honest empty state.
    return null;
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
