import { NextRequest, NextResponse } from "next/server";

// Google Places (New) photo resource names look like
// `places/{placeId}/photos/{photoId}` where each id segment may contain any
// url-safe characters, so we only reject path separators.
const PHOTO_NAME_REGEX = /^places\/[^/]+\/photos\/[^/]+$/;

const DEFAULT_MAX_WIDTH_PX = 1000;
const MAX_WIDTH_PX_CLAMP = 1600;
const MIN_WIDTH_PX = 1;

function resolveMaxWidthPx(raw: string | null): number {
  const parsed = Number.parseInt((raw || "").trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_MAX_WIDTH_PX;
  return Math.min(MAX_WIDTH_PX_CLAMP, Math.max(MIN_WIDTH_PX, parsed));
}

export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name")?.trim() || "";

  if (!PHOTO_NAME_REGEX.test(name)) {
    return NextResponse.json(
      { error: "Invalid place photo reference" },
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

  const maxWidthPx = resolveMaxWidthPx(
    request.nextUrl.searchParams.get("maxWidthPx")
  );

  try {
    // Places API (New) media endpoint with the key in the URL; follow the
    // redirect to the actual image bytes so we return them directly.
    const upstreamUrl = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${maxWidthPx}&key=${apiKey}`;
    const upstreamRes = await fetch(upstreamUrl, {
      redirect: "follow",
      next: { revalidate: 86400 },
    });

    if (!upstreamRes.ok) {
      // Propagate the upstream failure status. Never redirect to a stock or
      // generic fallback image.
      return NextResponse.json(
        { error: "Failed to fetch place photo" },
        { status: upstreamRes.status }
      );
    }

    const contentType = upstreamRes.headers.get("content-type") || "image/jpeg";
    const buffer = await upstreamRes.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err) {
    console.error("Photo proxy error:", err);
    return NextResponse.json({ error: "Photo proxy failed" }, { status: 502 });
  }
}
