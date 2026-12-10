import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  computeSingaporeTravelEstimates,
  isWithinSingapore,
  rollFromDataset,
} from "@/lib/singapore";
import type {
  CompactEateryRecord,
  GachaFilters,
  GachaRollResponse,
} from "@/lib/types";

let serverEateriesCache: CompactEateryRecord[] | null = null;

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
            "Coordinates are outside Singapore. Select a Singapore MRT/LRT station or 6-digit Singapore postal code.",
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

    // Optional Live Google Places API (New) & Routes API enrichment when GOOGLE_MAPS_API_KEY is configured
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
              "X-Goog-FieldMask":
                "places.id,places.photos,places.rating,places.userRatingCount,places.currentOpeningHours",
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
            result.receipt.userRatingCount = gPlace.userRatingCount;
          }
          const photoName = gPlace?.photos?.[0]?.name;
          if (photoName) {
            result.receipt.serverPhotoUrl = `/api/photo?name=${encodeURIComponent(
              photoName
            )}`;
          }
        }

        // Exact pedestrian walking route from Google Routes API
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
        // Proceed cleanly with OneMap-verified dataset coordinates & Wikimedia real store photos
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Error in /api/gacha:", err);
    return NextResponse.json(
      { error: "Machine jammed momentarily — give the knob another turn!" },
      { status: 500 }
    );
  }
}
