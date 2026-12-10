import {
  isWithinSingapore,
  rollFromDataset,
  withBasePath,
} from "./singapore";
import type {
  CompactEateryRecord,
  DinerReview,
  GachaFilters,
  GachaRollResponse,
  UserLocation,
} from "./types";

const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

let cachedEateries: CompactEateryRecord[] | null = null;
let eateriesPromise: Promise<CompactEateryRecord[]> | null = null;

const postalSectorCache = new Map<
  string,
  Record<string, [number, number, string, string]>
>();

const reviewSectorCache = new Map<string, Record<string, DinerReview[]>>();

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

export async function lookupExactPostalCode(
  rawInput: string
): Promise<UserLocation> {
  const digits = rawInput.replace(/\D/g, "");
  if (digits.length !== 6) {
    throw new Error("Please enter a valid 6-digit Singapore postal code (e.g. 462208, 556083, 069184).");
  }

  const sector = digits.slice(0, 2);
  let shard = postalSectorCache.get(sector);
  if (!shard) {
    const res = await fetch(withBasePath(`/data/postal/${sector}.json`));
    if (res.ok) {
      shard = (await res.json()) as Record<
        string,
        [number, number, string, string]
      >;
      postalSectorCache.set(sector, shard);
    }
  }

  const hit = shard?.[digits];
  if (hit && isWithinSingapore(hit[0], hit[1])) {
    const [lat, lng, street, building] = hit;
    return {
      lat,
      lng,
      postal: digits,
      label: building ? `${building}` : street || `Singapore ${digits}`,
      sublabel: [street, `Singapore ${digits}`].filter(Boolean).join(", "),
    };
  }

  // Fallback to server Google Geocoding if a brand-new BTO postal code wasn't in the OneMap shard yet
  if (!IS_STATIC_EXPORT) {
    try {
      const res = await fetch(`/api/geocode?query=${encodeURIComponent(digits)}`);
      if (
        res.ok &&
        (res.headers.get("content-type") || "").includes("application/json")
      ) {
        const data = (await res.json()) as {
          matched?: boolean;
          lat?: number;
          lng?: number;
          label?: string;
          sublabel?: string;
        };
        if (
          data.matched &&
          typeof data.lat === "number" &&
          typeof data.lng === "number"
        ) {
          return {
            lat: data.lat,
            lng: data.lng,
            postal: digits,
            label: data.label || `Singapore ${digits}`,
            sublabel: data.sublabel || `Singapore ${digits}`,
          };
        }
      }
    } catch {
      // ignore
    }
  }

  throw new Error(
    `Postal code ${digits} was not found in Singapore's OneMap building directory. Double-check the 6 digits!`
  );
}

/** Loads real customer reviews for an eatery from its postal-sector review shard */
export async function loadReviewsForEatery(
  eateryId: string,
  postal: string
): Promise<DinerReview[]> {
  const sector = postal && postal.length === 6 ? postal.slice(0, 2) : "00";
  let shard = reviewSectorCache.get(sector);
  if (!shard) {
    try {
      const res = await fetch(withBasePath(`/data/reviews/${sector}.json`));
      if (res.ok) {
        shard = (await res.json()) as Record<string, DinerReview[]>;
        reviewSectorCache.set(sector, shard);
      }
    } catch {
      return [];
    }
  }
  return shard?.[eateryId] || [];
}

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
        };
        if (!res.ok) {
          throw new Error(
            data.error || "No matching eateries within your chosen distance."
          );
        }
        return data;
      }
    } catch (err) {
      if (!(err instanceof TypeError) && !(err instanceof SyntaxError)) {
        throw err;
      }
    }
  }

  const eateries = await loadSingaporeEateries();
  const rolled = rollFromDataset({
    eateries,
    ...params,
  });

  // Attach real Singapore customer reviews from the postal sector shard
  const reviews = await loadReviewsForEatery(
    rolled.receipt.id,
    rolled.receipt.postal
  );
  if (reviews.length > 0) {
    rolled.receipt.reviews = reviews;
  }
  return rolled;
}
