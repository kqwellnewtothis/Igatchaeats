import { NextRequest, NextResponse } from "next/server";
import {
  isWithinSingapore,
  resolveSingaporeManualQuery,
} from "@/lib/singapore";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("query")?.trim() || "";

  if (!query || query.length < 2) {
    return NextResponse.json(
      { error: "Please enter a 6-digit Singapore postal code or neighborhood." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();

  // 1. Live Google Geocoding API restricted to Singapore (when configured)
  if (apiKey) {
    try {
      const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      url.searchParams.set("address", `${query}, Singapore`);
      url.searchParams.set("components", "country:SG");
      url.searchParams.set("region", "sg");
      url.searchParams.set("key", apiKey);

      const res = await fetch(url.toString(), { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          status?: string;
          results?: Array<{
            formatted_address?: string;
            geometry?: { location?: { lat?: number; lng?: number } };
          }>;
        };

        const first = data.results?.[0];
        const lat = first?.geometry?.location?.lat;
        const lng = first?.geometry?.location?.lng;

        if (
          typeof lat === "number" &&
          typeof lng === "number" &&
          isWithinSingapore(lat, lng)
        ) {
          const cleanLabel = (first?.formatted_address || query)
            .replace(/,\s*Singapore(\s*\d{6})?$/i, "")
            .trim();
          return NextResponse.json({
            lat,
            lng,
            label: cleanLabel || `SG ${query}`,
            demoMode: false,
          });
        }
      }
    } catch (err) {
      console.error("Google Geocoding API fallback triggered:", err);
    }
  }

  // 2. Built-in Singapore 6-digit Postal Sector & Neighborhood Resolver
  const offlineMatch = resolveSingaporeManualQuery(query);
  if (offlineMatch) {
    return NextResponse.json({
      ...offlineMatch,
      demoMode: !apiKey,
    });
  }

  return NextResponse.json(
    {
      error:
        "Couldn't match that Singapore postal code or neighborhood. Try a 6-digit SG postal code (e.g. 069184, 160055, 428770) or pick an MRT station!",
    },
    { status: 404 }
  );
}
