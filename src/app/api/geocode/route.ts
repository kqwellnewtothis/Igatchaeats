import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { isWithinSingapore } from "@/lib/singapore";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("query")?.trim() || "";

  if (!query || query.length < 2) {
    return NextResponse.json(
      { error: "Enter a 6-digit Singapore postal code, MRT station, or address." },
      { status: 400 }
    );
  }

  // 1. Exact 6-digit Singapore postal code lookup from OneMap postal shards
  const postalMatch = query.match(/\b(\d{6})\b/);
  if (postalMatch) {
    const postal6 = postalMatch[1];
    const sector = postal6.slice(0, 2);
    try {
      const shardPath = path.join(
        process.cwd(),
        "public",
        "data",
        "postal",
        `${sector}.json`
      );
      const raw = await fs.readFile(shardPath, "utf-8");
      const shard = JSON.parse(raw) as Record<
        string,
        [number, number, string, string]
      >;
      const hit = shard[postal6];
      if (hit && isWithinSingapore(hit[0], hit[1])) {
        return NextResponse.json({
          matched: true,
          lat: hit[0],
          lng: hit[1],
          label: hit[3]
            ? `${hit[3]} (S${postal6})`
            : `${hit[2] || "Singapore"} (S${postal6})`,
          sublabel: [hit[2], `Singapore ${postal6}`].filter(Boolean).join(", "),
          postal: postal6,
        });
      }
    } catch {
      // fall through to Google Geocoding if configured
    }
  }

  // 2. Live Google Geocoding API restricted to Singapore when GOOGLE_MAPS_API_KEY is present
  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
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
            matched: true,
            lat,
            lng,
            label: cleanLabel || query,
            sublabel: first?.formatted_address || "Singapore",
          });
        }
      }
    } catch {
      // let client search OneMap stations & 16,720 venues
    }
  }

  return NextResponse.json({ matched: false });
}
