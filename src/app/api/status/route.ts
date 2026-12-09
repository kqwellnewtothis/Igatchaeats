import { NextResponse } from "next/server";

export async function GET() {
  const hasApiKey = Boolean(process.env.GOOGLE_MAPS_API_KEY?.trim());
  return NextResponse.json({
    demoMode: !hasApiKey,
  });
}
