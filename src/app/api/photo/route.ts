import { NextRequest, NextResponse } from "next/server";

const PHOTO_NAME_REGEX = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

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

  try {
    const upstreamUrl = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=900`;
    const upstreamRes = await fetch(upstreamUrl, {
      headers: {
        "X-Goog-Api-Key": apiKey,
      },
      next: { revalidate: 86400 },
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { error: "Failed to fetch place photo" },
        { status: upstreamRes.status }
      );
    }

    const contentType =
      upstreamRes.headers.get("content-type") || "image/jpeg";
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
    return NextResponse.json(
      { error: "Photo proxy failed" },
      { status: 502 }
    );
  }
}
