import { rollDemoSingaporePlace } from "./demoPlaces";
import { resolveSingaporeManualQuery } from "./singapore";
import type { GachaApiResponse, GachaFilters } from "./types";

const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

export async function requestGachaRoll(params: {
  lat: number;
  lng: number;
  filters: GachaFilters;
  excludeIds: string[];
}): Promise<GachaApiResponse> {
  if (IS_STATIC_EXPORT) {
    return rollDemoSingaporePlace(params);
  }

  try {
    const res = await fetch("/api/gacha", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      // Static hosting or non-JSON proxy response — seamlessly fall back to Demo Mode
      return rollDemoSingaporePlace(params);
    }

    const data = (await res.json()) as GachaApiResponse & { error?: string };
    if (!res.ok) {
      throw new Error(
        data.error ||
          "No open spots matched right now. Try adjusting your filters!"
      );
    }
    return data;
  } catch (err) {
    if (err instanceof TypeError || err instanceof SyntaxError) {
      return rollDemoSingaporePlace(params);
    }
    throw err;
  }
}

export async function requestSingaporeGeocode(query: string): Promise<{
  lat: number;
  lng: number;
  label: string;
  demoMode: boolean;
}> {
  if (IS_STATIC_EXPORT) {
    const match = resolveSingaporeManualQuery(query);
    if (!match) {
      throw new Error(
        "Couldn't match that SG postal code or neighborhood. Try a 6-digit Singapore postal code (e.g. 069184, 160056, 428770) or pick an MRT station!"
      );
    }
    return { ...match, demoMode: true };
  }

  try {
    const res = await fetch(
      `/api/geocode?query=${encodeURIComponent(query.trim())}`
    );

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const match = resolveSingaporeManualQuery(query);
      if (!match) {
        throw new Error(
          "Couldn't match that SG postal code or neighborhood. Try a 6-digit Singapore postal code or pick an MRT station!"
        );
      }
      return { ...match, demoMode: true };
    }

    const data = (await res.json()) as {
      lat?: number;
      lng?: number;
      label?: string;
      demoMode?: boolean;
      error?: string;
    };

    if (
      !res.ok ||
      typeof data.lat !== "number" ||
      typeof data.lng !== "number"
    ) {
      throw new Error(
        data.error ||
          "Couldn't match that SG postal code. Try a 6-digit Singapore postal code!"
      );
    }

    return {
      lat: data.lat,
      lng: data.lng,
      label: data.label || query.trim(),
      demoMode: Boolean(data.demoMode),
    };
  } catch (err) {
    if (err instanceof TypeError || err instanceof SyntaxError) {
      const match = resolveSingaporeManualQuery(query);
      if (match) return { ...match, demoMode: true };
    }
    throw err;
  }
}
