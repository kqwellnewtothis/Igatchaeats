import { NextRequest, NextResponse } from "next/server";
import {
  getFallbackIllustration,
  rollDemoSingaporePlace,
} from "@/lib/demoPlaces";
import {
  calculateHaversineMeters,
  computeCapsuleRarity,
  estimateWalkingFromCoords,
  getRadiusMeters,
  isWithinSingapore,
} from "@/lib/singapore";
import type {
  GachaApiResponse,
  GachaFilters,
  PriceSymbol,
  RolledPlace,
} from "@/lib/types";

interface GooglePlaceNew {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  businessStatus?: string;
  currentOpeningHours?: {
    openNow?: boolean;
    weekdayDescriptions?: string[];
    periods?: Array<{
      close?: { hour?: number; minute?: number; day?: number };
    }>;
  };
  photos?: Array<{ name?: string }>;
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  types?: string[];
  editorialSummary?: { text?: string };
  servesVegetarianFood?: boolean;
  googleMapsUri?: string;
}

const PLACES_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.shortFormattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.businessStatus",
  "places.currentOpeningHours",
  "places.photos",
  "places.primaryType",
  "places.primaryTypeDisplayName",
  "places.types",
  "places.editorialSummary",
  "places.servesVegetarianFood",
  "places.googleMapsUri",
].join(",");

function mapGooglePriceLevel(
  priceLevel?: string,
  types?: string[],
  name?: string
): PriceSymbol {
  switch (priceLevel) {
    case "PRICE_LEVEL_FREE":
    case "PRICE_LEVEL_INEXPENSIVE":
      return "$";
    case "PRICE_LEVEL_MODERATE":
      return "$$";
    case "PRICE_LEVEL_EXPENSIVE":
    case "PRICE_LEVEL_VERY_EXPENSIVE":
      return "$$$";
    default: {
      const lower = `${name || ""} ${(types || []).join(" ")}`.toLowerCase();
      if (
        lower.includes("hawker") ||
        lower.includes("kopitiam") ||
        lower.includes("food centre") ||
        lower.includes("food court") ||
        lower.includes("prata") ||
        lower.includes("nasi") ||
        lower.includes("noodle") ||
        lower.includes("meal_takeaway")
      ) {
        return "$";
      }
      return "$$";
    }
  }
}

function formatHour12(hour: number, minute = 0): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const minStr = minute.toString().padStart(2, "0");
  return `${h12}:${minStr} ${suffix}`;
}

function extractClosingText(
  openingHours?: GooglePlaceNew["currentOpeningHours"]
): string {
  if (!openingHours) return "Open Now";

  // Check weekdayDescriptions in Singapore day-of-week
  if (openingHours.weekdayDescriptions?.length) {
    const sgWeekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Singapore",
      weekday: "long",
    }).format(new Date());

    const todayLine = openingHours.weekdayDescriptions.find((line) =>
      line.toLowerCase().startsWith(sgWeekday.toLowerCase())
    );
    if (todayLine) {
      if (/open 24 hours/i.test(todayLine)) {
        return "Open 24 Hours";
      }
      // Match the last closing time on today's schedule (e.g., "11:00 AM – 10:00 PM")
      const rangeMatches = [
        ...todayLine.matchAll(/[–-]\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?)/gi),
      ];
      if (rangeMatches.length > 0) {
        const lastClose = rangeMatches[rangeMatches.length - 1][1].trim();
        return `Closes at ${lastClose}`;
      }
    }
  }

  const firstClose = openingHours.periods?.[0]?.close;
  if (firstClose && typeof firstClose.hour === "number") {
    return `Closes at ${formatHour12(firstClose.hour, firstClose.minute || 0)}`;
  }

  return "Open right now";
}

async function computeWalkingRoute(params: {
  apiKey: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
}): Promise<{
  distanceMeters: number;
  walkMinutes: number;
  walkSource: "routes_api" | "haversine";
}> {
  const { apiKey, originLat, originLng, destLat, destLng } = params;
  try {
    const res = await fetch(
      "https://routes.googleapis.com/directions/v2:computeRoutes",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "routes.duration,routes.distanceMeters",
        },
        body: JSON.stringify({
          origin: {
            location: {
              latLng: { latitude: originLat, longitude: originLng },
            },
          },
          destination: {
            location: {
              latLng: { latitude: destLat, longitude: destLng },
            },
          },
          travelMode: "WALK",
        }),
        cache: "no-store",
      }
    );

    if (res.ok) {
      const data = (await res.json()) as {
        routes?: Array<{ distanceMeters?: number; duration?: string }>;
      };
      const route = data.routes?.[0];
      if (route && typeof route.distanceMeters === "number") {
        const seconds = route.duration
          ? parseInt(route.duration.replace("s", ""), 10)
          : Math.round((route.distanceMeters / 80) * 60);
        const walkMinutes = Math.max(
          1,
          Math.round((Number.isFinite(seconds) ? seconds : 60) / 60)
        );
        return {
          distanceMeters: route.distanceMeters,
          walkMinutes,
          walkSource: "routes_api",
        };
      }
    }
  } catch {
    // Cleanly fall back to Haversine ~80m/min walking estimate
  }

  const fallback = estimateWalkingFromCoords(
    originLat,
    originLng,
    destLat,
    destLng
  );
  return { ...fallback, walkSource: "haversine" };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      lat?: number;
      lng?: number;
      filters?: Partial<GachaFilters>;
      excludeIds?: string[];
    };

    const lat = Number(body.lat);
    const lng = Number(body.lng);

    if (!isWithinSingapore(lat, lng)) {
      return NextResponse.json(
        {
          error:
            "Coordinates appear to be outside Singapore. Pick an SG MRT station or 6-digit Singapore postal code!",
        },
        { status: 400 }
      );
    }

    const filters: GachaFilters = {
      distanceMode: body.filters?.distanceMode === "willing" ? "willing" : "lazy",
      budget:
        body.filters?.budget === "$" ||
        body.filters?.budget === "$$" ||
        body.filters?.budget === "$$$"
          ? body.filters.budget
          : "any",
      halal: Boolean(body.filters?.halal),
      vegetarian: Boolean(body.filters?.vegetarian),
      supper: Boolean(body.filters?.supper),
    };

    const excludeIds = Array.isArray(body.excludeIds)
      ? body.excludeIds.slice(0, 40)
      : [];

    const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();

    // Automatic Demo Mode fallback when GOOGLE_MAPS_API_KEY is not configured
    if (!apiKey) {
      const demoResponse = rollDemoSingaporePlace({
        lat,
        lng,
        filters,
        excludeIds,
      });
      return NextResponse.json(demoResponse);
    }

    const radiusMeters = getRadiusMeters(filters.distanceMode);

    const includedTypes = filters.vegetarian
      ? ["vegetarian_restaurant", "vegan_restaurant", "indian_restaurant", "restaurant", "cafe"]
      : filters.halal
      ? [
          "malay_restaurant",
          "indonesian_restaurant",
          "middle_eastern_restaurant",
          "indian_restaurant",
          "turkish_restaurant",
          "restaurant",
          "cafe",
        ]
      : [
          "restaurant",
          "cafe",
          "bakery",
          "meal_takeaway",
          "chinese_restaurant",
          "japanese_restaurant",
          "korean_restaurant",
          "malay_restaurant",
          "indian_restaurant",
          "thai_restaurant",
          "indonesian_restaurant",
          "seafood_restaurant",
          "ramen_restaurant",
        ];

    // Primary Query: Google Places API (New) — places:searchNearby
    const nearbyRes = await fetch(
      "https://places.googleapis.com/v1/places:searchNearby",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": PLACES_FIELD_MASK,
        },
        body: JSON.stringify({
          includedTypes,
          excludedTypes: [
            "gas_station",
            "convenience_store",
            "supermarket",
            "grocery_store",
            "lodging",
            "hotel",
          ],
          maxResultCount: 20,
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: radiusMeters,
            },
          },
        }),
        cache: "no-store",
      }
    );

    if (!nearbyRes.ok) {
      // If key is invalid or Places API (New) not yet enabled, surface clean error or fallback
      const errText = await nearbyRes.text();
      console.error("Google Places API (New) error:", nearbyRes.status, errText);
      return NextResponse.json(
        {
          error:
            "Google Places API (New) returned an error. Check that Places API (New) is enabled on your GOOGLE_MAPS_API_KEY in Google Cloud Console.",
        },
        { status: 502 }
      );
    }

    const nearbyData = (await nearbyRes.json()) as {
      places?: GooglePlaceNew[];
    };
    let rawPlaces = nearbyData.places || [];

    // Supplementary searchText if Halal or Supper mode needs specific keyword precision within the radius
    if (filters.halal || filters.supper) {
      const queryTerms = [
        filters.halal ? "halal" : "",
        filters.vegetarian ? "vegetarian" : "",
        filters.supper ? "supper late night food" : "food restaurant",
      ]
        .filter(Boolean)
        .join(" ");

      try {
        const textRes = await fetch(
          "https://places.googleapis.com/v1/places:searchText",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Goog-Api-Key": apiKey,
              "X-Goog-FieldMask": PLACES_FIELD_MASK,
            },
            body: JSON.stringify({
              textQuery: queryTerms,
              openNow: true,
              maxResultCount: 15,
              locationBias: {
                circle: {
                  center: { latitude: lat, longitude: lng },
                  radius: radiusMeters,
                },
              },
            }),
            cache: "no-store",
          }
        );
        if (textRes.ok) {
          const textData = (await textRes.json()) as {
            places?: GooglePlaceNew[];
          };
          const withinCircle = (textData.places || []).filter((p) => {
            if (!p.location?.latitude || !p.location?.longitude) return false;
            return (
              calculateHaversineMeters(
                lat,
                lng,
                p.location.latitude,
                p.location.longitude
              ) <= radiusMeters
            );
          });
          // Merge prioritizing keyword-matched halal/supper results
          const seen = new Set(withinCircle.map((p) => p.id));
          rawPlaces = [
            ...withinCircle,
            ...rawPlaces.filter((p) => !seen.has(p.id)),
          ];
        }
      } catch {
        // Proceed with nearby places if supplementary text search fails
      }
    }

    // Strict filter: legitimate, currently open, operational food establishments ONLY
    const strictlyOpenAndOperational = rawPlaces.filter((p) => {
      if (!p.id || !p.displayName?.text) return false;
      if (!p.location?.latitude || !p.location?.longitude) return false;
      if (p.businessStatus !== "OPERATIONAL") return false;
      if (p.currentOpeningHours?.openNow !== true) return false;
      return true;
    });

    if (strictlyOpenAndOperational.length === 0) {
      return NextResponse.json(
        {
          error:
            filters.distanceMode === "lazy"
              ? "No open food spots found within 800m right now! Try switching to 'Willing to Walk' or adjusting filters."
              : "No open food spots matched your filters nearby right now. Try relaxing your budget or dietary filters!",
        },
        { status: 404 }
      );
    }

    // Apply budget & dietary matching
    const filtered = strictlyOpenAndOperational.filter((p) => {
      const priceSym = mapGooglePriceLevel(
        p.priceLevel,
        p.types,
        p.displayName?.text
      );
      if (filters.budget !== "any" && priceSym !== filters.budget) {
        return false;
      }
      if (filters.vegetarian) {
        const hay = `${p.displayName?.text} ${(p.types || []).join(" ")}`.toLowerCase();
        const isVeg =
          p.servesVegetarianFood === true ||
          hay.includes("vegetarian") ||
          hay.includes("vegan") ||
          hay.includes("veggie") ||
          hay.includes("green");
        if (!isVeg) return false;
      }
      if (filters.halal) {
        const hay = `${p.displayName?.text} ${(p.types || []).join(" ")} ${
          p.editorialSummary?.text || ""
        }`.toLowerCase();
        if (hay.includes("pork") || hay.includes("bak kut teh") || hay.includes("bar") || hay.includes("pub")) {
          return false;
        }
      }
      return true;
    });

    const candidateList =
      filtered.length > 0 ? filtered : strictlyOpenAndOperational;

    // No-repeat session memory
    const excludeSet = new Set(excludeIds);
    let unseen = candidateList.filter((p) => !excludeSet.has(p.id));
    let cycleReset = false;
    if (unseen.length === 0) {
      unseen = candidateList;
      cycleReset = excludeIds.length > 0;
    }

    const chosen = unseen[Math.floor(Math.random() * unseen.length)];
    const destLat = chosen.location!.latitude!;
    const destLng = chosen.location!.longitude!;

    const priceSymbol = mapGooglePriceLevel(
      chosen.priceLevel,
      chosen.types,
      chosen.displayName?.text
    );
    const rating = chosen.rating ?? 4.3;
    const userRatingCount = chosen.userRatingCount ?? 45;
    const rarity = computeCapsuleRarity(priceSymbol, rating, userRatingCount);

    const walkInfo = await computeWalkingRoute({
      apiKey,
      originLat: lat,
      originLng: lng,
      destLat,
      destLng,
    });

    const fallbackPhotoUrl = getFallbackIllustration({
      priceSymbol,
      vegetarian: filters.vegetarian || chosen.servesVegetarianFood,
      halal: filters.halal,
      supper: filters.supper,
    });

    const firstPhotoName = chosen.photos?.[0]?.name;
    const photoUrl = firstPhotoName
      ? `/api/photo?name=${encodeURIComponent(firstPhotoName)}`
      : fallbackPhotoUrl;

    const tags: string[] = [];
    if (chosen.primaryTypeDisplayName?.text) {
      tags.push(chosen.primaryTypeDisplayName.text);
    }
    if (filters.halal) tags.push("Halal Filter");
    if (filters.vegetarian || chosen.servesVegetarianFood) {
      tags.push("Vegetarian-friendly");
    }
    if (filters.supper) tags.push("Supper Roll");

    const place: RolledPlace = {
      id: chosen.id,
      googlePlaceId: chosen.id,
      name: chosen.displayName!.text!,
      category:
        chosen.primaryTypeDisplayName?.text || "Singapore Eatery",
      address:
        chosen.shortFormattedAddress ||
        chosen.formattedAddress ||
        "Singapore",
      lat: destLat,
      lng: destLng,
      rating,
      userRatingCount,
      priceSymbol,
      rarity,
      openNow: true,
      closingText: extractClosingText(chosen.currentOpeningHours),
      walkMinutes: walkInfo.walkMinutes,
      distanceMeters: walkInfo.distanceMeters,
      walkSource: walkInfo.walkSource,
      photoUrl,
      fallbackPhotoUrl,
      summary: chosen.editorialSummary?.text,
      tags,
      googleMapsUri: chosen.googleMapsUri,
    };

    const response: GachaApiResponse = {
      place,
      demoMode: false,
      cycleReset,
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("Unexpected error in /api/gacha:", err);
    return NextResponse.json(
      { error: "Oops! Capsule jammed slightly — please give the crank another twist!" },
      { status: 500 }
    );
  }
}
