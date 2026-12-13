import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  buildSevenDayBusinessHours,
  computeSingaporeTravelEstimates,
  getSingaporeNowInfo,
  isWithinSingapore,
  rollFromDataset,
} from "@/lib/singapore";
import type {
  CompactEateryRecord,
  DinerReview,
  GachaFilters,
  GachaRollResponse,
} from "@/lib/types";

let serverEateriesCache: CompactEateryRecord[] | null = null;
const serverReviewShardCache = new Map<string, Record<string, DinerReview[]>>();

async function getServerEateries(): Promise<CompactEateryRecord[]> {
  if (serverEateriesCache) return serverEateriesCache;
  const filePath = path.join(
    process.cwd(),
    "public",
    "data",
    "sg-eateries.json"
  );
  const raw = await fs.readFile(filePath, "utf-8");
  serverEateriesCache = JSON.parse(raw) as CompactEateryRecord[];
  return serverEateriesCache;
}

async function getServerReviewsForEatery(
  eateryId: string,
  postal: string
): Promise<DinerReview[]> {
  const sector = postal && postal.length === 6 ? postal.slice(0, 2) : "00";
  let shard = serverReviewShardCache.get(sector);
  if (!shard) {
    try {
      const shardPath = path.join(
        process.cwd(),
        "public",
        "data",
        "reviews",
        `${sector}.json`
      );
      const raw = await fs.readFile(shardPath, "utf-8");
      shard = JSON.parse(raw) as Record<string, DinerReview[]>;
      serverReviewShardCache.set(sector, shard);
    } catch {
      return [];
    }
  }
  return shard?.[eateryId] || [];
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
            "Coordinates are outside Singapore. Enter a valid 6-digit Singapore postal code.",
        },
        { status: 400 }
      );
    }

    const filters: GachaFilters = {
      transportMode:
        body.filters?.transportMode === "walk_near" ||
        body.filters?.transportMode === "walk_1km" ||
        body.filters?.transportMode === "bus" ||
        body.filters?.transportMode === "taxi"
          ? body.filters.transportMode
          : "walk_1km",
      budget:
        body.filters?.budget === "$" ||
        body.filters?.budget === "$$" ||
        body.filters?.budget === "$$$"
          ? body.filters.budget
          : "any",
      setting:
        body.filters?.setting === "hawker" || body.filters?.setting === "aircon"
          ? body.filters.setting
          : "any",
      halal: Boolean(body.filters?.halal),
      vegetarian: Boolean(body.filters?.vegetarian),
      supper: Boolean(body.filters?.supper),
      openNowOnly:
        typeof body.filters?.openNowOnly === "boolean"
          ? body.filters.openNowOnly
          : true,
    };

    const excludeIds = Array.isArray(body.excludeIds)
      ? body.excludeIds.slice(0, 60)
      : [];

    const eateries = await getServerEateries();

    let result: GachaRollResponse;
    try {
      result = rollFromDataset({
        eateries,
        lat,
        lng,
        filters,
        excludeIds,
      });
    } catch (rollErr) {
      return NextResponse.json(
        {
          error:
            rollErr instanceof Error
              ? rollErr.message
              : "No matching eateries found in this distance ring.",
        },
        { status: 404 }
      );
    }

    // Attach real Singapore customer reviews from our 263k reviews shard
    const bundledReviews = await getServerReviewsForEatery(
      result.receipt.id,
      result.receipt.postal
    );
    if (bundledReviews.length > 0) {
      result.receipt.reviews = bundledReviews;
    }

    // Optional Live Google Business Directory enrichment when GOOGLE_MAPS_API_KEY is configured
    const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
    if (apiKey) {
      try {
        const textRes = await fetch(
          "https://places.googleapis.com/v1/places:searchText",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Goog-Api-Key": apiKey,
              "X-Goog-FieldMask": [
                "places.id",
                "places.photos",
                "places.rating",
                "places.userRatingCount",
                "places.regularOpeningHours",
                "places.currentOpeningHours",
                "places.reviews",
              ].join(","),
            },
            body: JSON.stringify({
              textQuery: `${result.receipt.cleanStoreName} ${result.receipt.address}`,
              maxResultCount: 1,
              locationBias: {
                circle: {
                  center: {
                    latitude: result.receipt.lat,
                    longitude: result.receipt.lng,
                  },
                  radius: 250,
                },
              },
            }),
            cache: "no-store",
          }
        );

        if (textRes.ok) {
          const textData = (await textRes.json()) as {
            places?: Array<{
              id?: string;
              rating?: number;
              userRatingCount?: number;
              photos?: Array<{ name?: string }>;
              regularOpeningHours?: { weekdayDescriptions?: string[] };
              reviews?: Array<{
                rating?: number;
                relativePublishTimeDescription?: string;
                text?: { text?: string };
                authorAttribution?: { displayName?: string };
              }>;
            }>;
          };
          const gPlace = textData.places?.[0];
          if (gPlace?.id) {
            result.receipt.googlePlaceId = gPlace.id;
            result.source = "google_places_live";
          }
          if (typeof gPlace?.rating === "number") {
            result.receipt.rating = gPlace.rating;
          }
          if (typeof gPlace?.userRatingCount === "number") {
            result.receipt.reviewCount = gPlace.userRatingCount;
          }
          if (gPlace?.photos?.length) {
            // Preserve Google's returned photo order (index 0 is the Maps hero
            // photo); take up to 5 and proxy them at maxWidthPx=1000.
            result.receipt.serverPhotoUrls = gPlace.photos
              .slice(0, 5)
              .map((p) => p.name)
              .filter((n): n is string => Boolean(n))
              .map(
                (n) => `/api/photo?name=${encodeURIComponent(n)}&maxWidthPx=1000`
              );
          }
          if (gPlace?.regularOpeningHours?.weekdayDescriptions?.length) {
            const { dayShort } = getSingaporeNowInfo();
            const joined = gPlace.regularOpeningHours.weekdayDescriptions
              .map((line) => {
                const idx = line.indexOf(":");
                if (idx < 0) return "";
                return `${line.slice(0, 3)}: ${line.slice(idx + 1).trim()}`;
              })
              .filter(Boolean)
              .join(" | ");
            if (joined) {
              result.receipt.sevenDayHours = buildSevenDayBusinessHours(
                joined,
                dayShort
              );
            }
          }
          if (gPlace?.reviews?.length) {
            const googleRevs: DinerReview[] = gPlace.reviews
              .slice(0, 3)
              .map((rv) => ({
                au: rv.authorAttribution?.displayName || "Google Reviewer",
                dt: rv.relativePublishTimeDescription || "Google Review",
                st: rv.rating || 4.5,
                ti: "Google Directory Review",
                tx: (rv.text?.text || "").slice(0, 240),
              }))
              .filter((rv) => rv.tx.length > 5);
            if (googleRevs.length > 0) {
              result.receipt.reviews = googleRevs;
            }
          }
        }

        const routeRes = await fetch(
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
                location: { latLng: { latitude: lat, longitude: lng } },
              },
              destination: {
                location: {
                  latLng: {
                    latitude: result.receipt.lat,
                    longitude: result.receipt.lng,
                  },
                },
              },
              travelMode: "WALK",
            }),
            cache: "no-store",
          }
        );

        if (routeRes.ok) {
          const routeData = (await routeRes.json()) as {
            routes?: Array<{ distanceMeters?: number; duration?: string }>;
          };
          const r0 = routeData.routes?.[0];
          if (typeof r0?.distanceMeters === "number") {
            const secs = r0.duration
              ? parseInt(r0.duration.replace("s", ""), 10)
              : Math.round((r0.distanceMeters / 78) * 60);
            const mins = Math.max(1, Math.round(secs / 60));
            result.receipt.travel = computeSingaporeTravelEstimates(
              lat,
              lng,
              result.receipt.lat,
              result.receipt.lng,
              r0.distanceMeters,
              mins
            );
          }
        }
      } catch {
        // Proceed cleanly with OneMap dataset & bundled real reviews
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Error in /api/gacha:", err);
    return NextResponse.json(
      { error: "Machine jammed momentarily — tap the dial again!" },
      { status: 500 }
    );
  }
}
