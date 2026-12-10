import {
  isWithinSingapore,
  rollFromDataset,
  withBasePath,
} from "./singapore";
import type {
  CompactEateryRecord,
  GachaFilters,
  GachaRollResponse,
  StationRecord,
} from "./types";

const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

let cachedEateries: CompactEateryRecord[] | null = null;
let eateriesPromise: Promise<CompactEateryRecord[]> | null = null;

let cachedStations: StationRecord[] | null = null;
let stationsPromise: Promise<StationRecord[]> | null = null;

const postalSectorCache = new Map<
  string,
  Record<string, [number, number, string, string]>
>();

export async function loadSingaporeEateries(): Promise<CompactEateryRecord[]> {
  if (cachedEateries) return cachedEateries;
  if (!eateriesPromise) {
    eateriesPromise = fetch(withBasePath("/data/sg-eateries.json"))
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load SG eateries dataset");
        return res.json() as Promise<CompactEateryRecord[]>;
      })
      .then((data) => {
        cachedEateries = data;
        return data;
      })
      .catch((err) => {
        eateriesPromise = null;
        throw err;
      });
  }
  return eateriesPromise;
}

export async function loadSingaporeStations(): Promise<StationRecord[]> {
  if (cachedStations) return cachedStations;
  if (!stationsPromise) {
    stationsPromise = fetch(withBasePath("/data/sg-stations.json"))
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load SG stations");
        return res.json() as Promise<StationRecord[]>;
      })
      .then((data) => {
        cachedStations = data;
        return data;
      })
      .catch((err) => {
        stationsPromise = null;
        throw err;
      });
  }
  return stationsPromise;
}

export async function lookupPostalShard(
  postal6: string
): Promise<{
  lat: number;
  lng: number;
  street: string;
  building: string;
} | null> {
  const sector = postal6.slice(0, 2);
  let shard = postalSectorCache.get(sector);
  if (!shard) {
    const res = await fetch(withBasePath(`/data/postal/${sector}.json`));
    if (!res.ok) return null;
    shard = (await res.json()) as Record<
      string,
      [number, number, string, string]
    >;
    postalSectorCache.set(sector, shard);
  }
  const hit = shard[postal6];
  if (!hit) return null;
  return {
    lat: hit[0],
    lng: hit[1],
    street: hit[2],
    building: hit[3],
  };
}

/**
 * Resolves any 6-digit Singapore postal code (to exact OneMap building lat/lng),
 * MRT/LRT station, mall, hawker centre, street, or neighborhood name.
 */
export async function resolveExactSingaporeLocation(rawQuery: string): Promise<{
  lat: number;
  lng: number;
  label: string;
  sublabel: string;
  postal?: string;
}> {
  const query = rawQuery.trim();
  if (!query) {
    throw new Error("Enter a 6-digit Singapore postal code, MRT station, or building.");
  }

  // 1. Exact 6-digit Singapore postal code lookup against 121,360 OneMap buildings
  const postalMatch = query.match(/\b(\d{6})\b/);
  if (postalMatch) {
    const postal6 = postalMatch[1];
    const hit = await lookupPostalShard(postal6);
    if (hit && isWithinSingapore(hit.lat, hit.lng)) {
      return {
        lat: hit.lat,
        lng: hit.lng,
        label: hit.building
          ? `${hit.building} (S${postal6})`
          : `${hit.street || "Singapore"} (S${postal6})`,
        sublabel: [hit.street, `Singapore ${postal6}`]
          .filter(Boolean)
          .join(", "),
        postal: postal6,
      };
    }
  }

  // 2. If running on Next.js server with GOOGLE_MAPS_API_KEY, query Google Geocoding API
  if (!IS_STATIC_EXPORT) {
    try {
      const res = await fetch(
        `/api/geocode?query=${encodeURIComponent(query)}`
      );
      if (
        res.ok &&
        (res.headers.get("content-type") || "").includes("application/json")
      ) {
        const data = (await res.json()) as {
          lat?: number;
          lng?: number;
          label?: string;
          sublabel?: string;
          postal?: string;
          matched?: boolean;
        };
        if (
          data.matched &&
          typeof data.lat === "number" &&
          typeof data.lng === "number"
        ) {
          return {
            lat: data.lat,
            lng: data.lng,
            label: data.label || query,
            sublabel: data.sublabel || "Singapore",
            postal: data.postal,
          };
        }
      }
    } catch {
      // Proceed to local OneMap stations & 16,720-venue index
    }
  }

  const lower = query.toLowerCase();

  // 3. Match against all 158 official Singapore MRT & LRT stations
  const stations = await loadSingaporeStations();
  const exactStation =
    stations.find(
      (s) =>
        s.shortName.toLowerCase() === lower ||
        s.name.toLowerCase() === lower
    ) ||
    stations.find((s) => s.name.toLowerCase().includes(lower));

  if (exactStation) {
    return {
      lat: exactStation.lat,
      lng: exactStation.lng,
      label: exactStation.name,
      sublabel: [
        exactStation.road,
        exactStation.postal ? `S${exactStation.postal}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      postal: exactStation.postal || undefined,
    };
  }

  // 4. Match against venues, malls, hawker centres, streets & areas across 16,720 SG eateries
  const eateries = await loadSingaporeEateries();
  const venueHit =
    eateries.find((e) => e.v && e.v.toLowerCase() === lower) ||
    eateries.find((e) => e.ar && e.ar.toLowerCase() === lower) ||
    eateries.find((e) => e.v && e.v.toLowerCase().includes(lower)) ||
    eateries.find((e) => e.a && e.a.toLowerCase().includes(lower)) ||
    eateries.find((e) => e.n.toLowerCase().includes(lower));

  if (venueHit) {
    return {
      lat: venueHit.la,
      lng: venueHit.ln,
      label: venueHit.v || venueHit.ar || query,
      sublabel: venueHit.a,
      postal: venueHit.p || undefined,
    };
  }

  throw new Error(
    `Couldn't find "${query}" in Singapore. Enter an exact 6-digit SG postal code (e.g. 556083, 462208, 069184), MRT station, or mall/hawker name.`
  );
}

/**
 * Rolls an eatery: uses server Google Places API enrichment if configured in .env.local,
 * otherwise rolls directly from the verified 16,720-store Singapore dataset.
 */
export async function executeGachaRoll(params: {
  lat: number;
  lng: number;
  filters: GachaFilters;
  excludeIds: string[];
}): Promise<GachaRollResponse> {
  if (!IS_STATIC_EXPORT) {
    try {
      const res = await fetch("/api/gacha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const data = (await res.json()) as GachaRollResponse & {
          error?: string;
          useClientDataset?: boolean;
        };
        if (!data.useClientDataset) {
          if (!res.ok) {
            throw new Error(
              data.error || "No matching eateries within your chosen distance."
            );
          }
          return data;
        }
      }
    } catch (err) {
      if (!(err instanceof TypeError) && !(err instanceof SyntaxError)) {
        throw err;
      }
    }
  }

  const eateries = await loadSingaporeEateries();
  return rollFromDataset({
    eateries,
    ...params,
  });
}
