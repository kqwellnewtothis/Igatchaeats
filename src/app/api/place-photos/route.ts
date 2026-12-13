import { NextRequest, NextResponse } from "next/server";

/**
 * Server-side resolver for real Google Places photos of an offline
 * (`sg_full_dataset`) roll that has no `serverPhotoUrls`. Matches the exact
 * stall by name biased to its OneMap coordinates and returns `/api/photo`
 * proxy URLs (so the Google Maps API key never leaves the server).
 */
export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name")?.trim() || "";
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  const lng = Number(request.nextUrl.searchParams.get("lng"));

  if (!name) {
    return NextResponse.json(
      { error: "Missing store name" },
      { status: 400 }
    );
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "GOOGLE_MAPS_API_KEY is not configured" },
      { status: 404 }
    );
  }

  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

  try {
    const body: {
      textQuery: string;
      maxResultCount: number;
      locationBias?: {
        circle: {
          center: { latitude: number; longitude: number };
          radius: number;
        };
      };
    } = {
      textQuery: name,
      maxResultCount: 1,
    };
    if (hasCoords) {
      body.locationBias = {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: 250,
        },
      };
    }

    const textRes = await fetch(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "places.photos",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      }
    );

    if (!textRes.ok) {
      return NextResponse.json(
        { error: "Place lookup failed", photoUrls: [] },
        { status: textRes.status }
      );
    }

    const textData = (await textRes.json()) as {
      places?: Array<{ photos?: Array<{ name?: string }> }>;
    };

    const photoUrls = (textData.places?.[0]?.photos || [])
      .slice(0, 5)
      .map((p) => p.name)
      .filter((n): n is string => Boolean(n))
      .map((n) => `/api/photo?name=${encodeURIComponent(n)}&maxWidthPx=1000`);

    return NextResponse.json({ photoUrls });
  } catch (err) {
    console.error("Place photos resolver error:", err);
    return NextResponse.json(
      { error: "Place photos resolver failed", photoUrls: [] },
      { status: 502 }
    );
  }
}
