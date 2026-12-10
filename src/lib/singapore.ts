import type {
  CapsuleColor,
  CompactEateryRecord,
  GachaFilters,
  GachaRollResponse,
  PriceSymbol,
  RolledEateryReceipt,
  TravelEstimates,
  TransportMode,
} from "./types";

export function withBasePath(assetPath: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  if (!assetPath.startsWith("/")) return `${base}/${assetPath}`;
  return `${base}${assetPath}`;
}

export const SINGAPORE_BOUNDS = {
  minLat: 1.15,
  maxLat: 1.48,
  minLng: 103.6,
  maxLng: 104.09,
};

export function isWithinSingapore(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= SINGAPORE_BOUNDS.minLat &&
    lat <= SINGAPORE_BOUNDS.maxLat &&
    lng >= SINGAPORE_BOUNDS.minLng &&
    lng <= SINGAPORE_BOUNDS.maxLng
  );
}

/** Exact Haversine straight-line distance in meters */
export function calculateStraightMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Computes realistic Singapore pedestrian walking, feeder bus/MRT transit,
 * and taxi/Grab travel distances, durations, and metered fare estimates.
 */
export function computeSingaporeTravelEstimates(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  overrideWalkMeters?: number,
  overrideWalkMinutes?: number
): TravelEstimates {
  const straightMeters = calculateStraightMeters(
    originLat,
    originLng,
    destLat,
    destLng
  );

  // Singapore HDB/urban pedestrian walkway detour factor (~1.28x straight line)
  const walkMeters =
    typeof overrideWalkMeters === "number"
      ? overrideWalkMeters
      : Math.max(25, Math.round(straightMeters * 1.28));

  // ~78m/min tropical walking pace including pedestrian crossings
  const walkMinutes =
    typeof overrideWalkMinutes === "number"
      ? overrideWalkMinutes
      : Math.max(1, Math.round(walkMeters / 78));

  // Urban road network factor (~1.34x straight line)
  const roadMeters = Math.max(walkMeters, Math.round(straightMeters * 1.34));

  // Singapore LTA bus stop spacing averages ~380m
  const busStops = Math.max(1, Math.round(roadMeters / 380));
  // Includes ~4 min walk/boarding wait + ~18.5 km/h urban bus/MRT speed
  const busMinutes = Math.max(4, Math.round(4 + roadMeters / 310));

  // Urban Singapore drive time (~34 km/h arterial average + 2 min pickup/dropoff)
  const taxiMinutes = Math.max(3, Math.round(2 + roadMeters / 570));

  // Singapore standard metered taxi / Grab range (flagdown ~S$4.60 + ~S$0.68/km)
  const roadKm = roadMeters / 1000;
  const lowFare = Math.max(6, Math.round(4.6 + roadKm * 0.65));
  const highFare = Math.max(lowFare + 3, Math.round(lowFare * 1.35 + 1));
  const taxiFareRange = `S$${lowFare}–$${highFare}`;

  return {
    straightMeters,
    walkMeters,
    walkMinutes,
    roadMeters,
    busStops,
    busMinutes,
    taxiMinutes,
    taxiFareRange,
  };
}

export function formatMeters(meters: number): string {
  if (meters < 1000) {
    return `${Math.max(15, Math.round(meters / 5) * 5)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export const TRANSPORT_MODE_SPEC: Record<
  TransportMode,
  {
    label: string;
    shortLabel: string;
    subtitle: string;
    maxRouteMeters: number;
    preferredMinMeters: number;
    googleTravelMode: "walking" | "transit" | "driving";
  }
> = {
  walk_near: {
    label: "Quick Walk",
    shortLabel: "≤ 550m Walk",
    subtitle: "Right downstairs · ~5–7 mins walk",
    maxRouteMeters: 550,
    preferredMinMeters: 0,
    googleTravelMode: "walking",
  },
  walk_1km: {
    label: "1 km Walk",
    shortLabel: "≤ 1.0 km Walk",
    subtitle: "Strict 1.0 km walking radius · ~10–13 mins",
    maxRouteMeters: 1000,
    preferredMinMeters: 0,
    googleTravelMode: "walking",
  },
  bus: {
    label: "Bus / MRT",
    shortLabel: "1–3 km Bus/MRT",
    subtitle: "2–7 bus stops or 1–2 MRT stops · ~8–15 mins",
    maxRouteMeters: 3000,
    preferredMinMeters: 550,
    googleTravelMode: "transit",
  },
  taxi: {
    label: "Taxi / Grab",
    shortLabel: "2–8 km Cab/Drive",
    subtitle: "Quick cab or drive across nearby towns · ~6–15 mins",
    maxRouteMeters: 8000,
    preferredMinMeters: 1500,
    googleTravelMode: "driving",
  },
};

export function pickCapsuleColor(
  priceSymbol: PriceSymbol,
  rating: number,
  isHawker: boolean
): CapsuleColor {
  if (rating >= 4.5) return "crimson";
  if (isHawker || priceSymbol === "$") return "emerald";
  if (priceSymbol === "$$") return "cobalt";
  return "amber";
}

function parseTime12ToMinutes(timeToken: string): number | null {
  const m = timeToken
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (!m) return null;
  let hh = parseInt(m[1], 10);
  const mm = m[2] ? parseInt(m[2], 10) : 0;
  const ampm = m[3];
  if (ampm === "pm" && hh !== 12) hh += 12;
  if (ampm === "am" && hh === 12) hh = 0;
  return hh * 60 + mm;
}

export function getSingaporeNowInfo(): {
  dayShort: string;
  minutesSinceMidnight: number;
  formattedSgt: string;
} {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat("en-SG", {
      timeZone: "Asia/Singapore",
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);

    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value || "";
    const dayShort = get("weekday").slice(0, 3);
    const hh = parseInt(get("hour") || "12", 10) % 24;
    const mm = parseInt(get("minute") || "0", 10);
    const formattedSgt = `${get("day")} ${get("month")} ${get("year")}, ${String(
      hh
    ).padStart(2, "0")}:${String(mm).padStart(2, "0")} SGT`;

    return {
      dayShort,
      minutesSinceMidnight: hh * 60 + mm,
      formattedSgt,
    };
  } catch {
    return {
      dayShort: "Fri",
      minutesSinceMidnight: 12 * 60,
      formattedSgt: now.toISOString(),
    };
  }
}

/**
 * Evaluates a store's operating hours schedule string against live Singapore Time (UTC+8).
 */
export function evaluateSingaporeHours(hoursStr: string): {
  isOpenNow: boolean;
  todayHours: string;
  openStatusText: string;
} {
  if (!hoursStr || !hoursStr.trim()) {
    const { minutesSinceMidnight } = getSingaporeNowInfo();
    const typicalOpen =
      minutesSinceMidnight >= 10 * 60 && minutesSinceMidnight <= 21 * 60 + 30;
    return {
      isOpenNow: typicalOpen,
      todayHours: "Hours vary by stall (typically 10:00am – 9:30pm)",
      openStatusText: typicalOpen
        ? "OPEN (TYPICAL HOURS)"
        : "CHECK STALL HOURS",
    };
  }

  const { dayShort, minutesSinceMidnight } = getSingaporeNowInfo();
  const lower = hoursStr.toLowerCase();

  if (lower.includes("24 hours") || lower.includes("00:00 - 23:59")) {
    return {
      isOpenNow: true,
      todayHours: "Open 24 Hours",
      openStatusText: "OPEN 24 HOURS",
    };
  }

  let todaySegment = "";

  if (hoursStr.startsWith("Daily:")) {
    todaySegment = hoursStr.replace(/^Daily:\s*/i, "").trim();
  } else if (hoursStr.includes("|")) {
    const segments = hoursStr.split("|").map((s) => s.trim());
    const match = segments.find((s) =>
      s.toLowerCase().startsWith(dayShort.toLowerCase())
    );
    if (match) {
      todaySegment = match.split(":").slice(1).join(":").trim();
    }
  } else {
    // Format like "11:00am - 10:00pm (Closed Mon)"
    const closedMatch = hoursStr.match(/\(Closed\s+([^)]+)\)/i);
    if (
      closedMatch &&
      closedMatch[1].toLowerCase().includes(dayShort.toLowerCase())
    ) {
      return {
        isOpenNow: false,
        todayHours: `Closed on ${dayShort}`,
        openStatusText: `CLOSED TODAY (${dayShort.toUpperCase()})`,
      };
    }
    todaySegment = hoursStr.replace(/\(Closed[^)]*\)/i, "").trim();
  }

  if (!todaySegment) {
    return {
      isOpenNow: true,
      todayHours: hoursStr,
      openStatusText: "OPEN TODAY",
    };
  }

  if (/^closed$/i.test(todaySegment)) {
    return {
      isOpenNow: false,
      todayHours: `Closed (${dayShort})`,
      openStatusText: "CLOSED TODAY",
    };
  }

  // Parse one or more ranges e.g. "11:00am - 02:30pm, 05:30pm - 10:00pm"
  const ranges = [
    ...todaySegment.matchAll(
      /(\d{1,2}(?::\d{2})?\s*(?:am|pm))\s*[-–]\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/gi
    ),
  ];

  if (ranges.length === 0) {
    return {
      isOpenNow: true,
      todayHours: todaySegment,
      openStatusText: "OPEN TODAY",
    };
  }

  for (const r of ranges) {
    const startMin = parseTime12ToMinutes(r[1]);
    const endMin = parseTime12ToMinutes(r[2]);
    if (startMin === null || endMin === null) continue;

    if (endMin > startMin) {
      if (
        minutesSinceMidnight >= startMin &&
        minutesSinceMidnight <= endMin
      ) {
        return {
          isOpenNow: true,
          todayHours: todaySegment,
          openStatusText: `OPEN NOW · CLOSES ${r[2].toUpperCase()}`,
        };
      }
    } else {
      // Crosses midnight e.g. 5:00pm - 2:00am
      if (
        minutesSinceMidnight >= startMin ||
        minutesSinceMidnight <= endMin
      ) {
        return {
          isOpenNow: true,
          todayHours: todaySegment,
          openStatusText: `OPEN LATE · TILL ${r[2].toUpperCase()}`,
        };
      }
    }
  }

  return {
    isOpenNow: false,
    todayHours: todaySegment,
    openStatusText: `CURRENTLY CLOSED · HOURS ${todaySegment}`,
  };
}

export function filterSingaporeEateries(params: {
  eateries: CompactEateryRecord[];
  lat: number;
  lng: number;
  filters: GachaFilters;
}): Array<{
  record: CompactEateryRecord;
  travel: TravelEstimates;
  hoursInfo: ReturnType<typeof evaluateSingaporeHours>;
}> {
  const { eateries, lat, lng, filters } = params;
  const modeSpec = TRANSPORT_MODE_SPEC[filters.transportMode];

  // Fast bounding-box pre-filter (~111,000m per degree lat)
  const maxStraightBound = modeSpec.maxRouteMeters;
  const latDelta = maxStraightBound / 108000;
  const lngDelta = maxStraightBound / 108000;

  const matches: Array<{
    record: CompactEateryRecord;
    travel: TravelEstimates;
    hoursInfo: ReturnType<typeof evaluateSingaporeHours>;
  }> = [];

  for (const e of eateries) {
    if (
      Math.abs(e.la - lat) > latDelta ||
      Math.abs(e.ln - lng) > lngDelta
    ) {
      continue;
    }

    // Budget filter
    if (filters.budget !== "any") {
      if (filters.budget === "$$$") {
        if (e.t !== "$$$" && e.t !== "$$$$") continue;
      } else if (e.t !== filters.budget) {
        continue;
      }
    }

    // Setting filter (Hawker/Kopitiam vs Air-Con/Cafe/Restaurant)
    const isHawker = (e.f & 8) !== 0;
    if (filters.setting === "hawker" && !isHawker) continue;
    if (filters.setting === "aircon" && isHawker) continue;

    // Dietary & Supper filters
    if (filters.halal && (e.f & 1) === 0) continue;
    if (filters.vegetarian && (e.f & 2) === 0) continue;
    if (filters.supper && (e.f & 4) === 0) continue;

    const travel = computeSingaporeTravelEstimates(lat, lng, e.la, e.ln);
    const activeDistance =
      filters.transportMode === "walk_near" ||
      filters.transportMode === "walk_1km"
        ? travel.walkMeters
        : travel.roadMeters;

    if (activeDistance > modeSpec.maxRouteMeters) continue;

    const hoursInfo = evaluateSingaporeHours(e.h);
    if (filters.openNowOnly && !hoursInfo.isOpenNow) continue;

    matches.push({ record: e, travel, hoursInfo });
  }

  return matches;
}

export function buildReceiptFromRecord(params: {
  record: CompactEateryRecord;
  travel: TravelEstimates;
  hoursInfo: ReturnType<typeof evaluateSingaporeHours>;
}): RolledEateryReceipt {
  const { record, travel, hoursInfo } = params;
  const { formattedSgt } = getSingaporeNowInfo();
  const isHalal = (record.f & 1) !== 0;
  const isVegetarian = (record.f & 2) !== 0;
  const isSupper = (record.f & 4) !== 0;
  const isHawker = (record.f & 8) !== 0;

  // Extract clean stall/store name without trailing "(Venue)" when venue is already shown separately
  const cleanStoreName = record.n.replace(/\s*\([^)]+\)\s*$/, "").trim() || record.n;
  const receiptSuffix = String(Math.floor(1000 + Math.random() * 9000));

  return {
    id: record.id,
    name: record.n,
    cleanStoreName,
    venue: record.v,
    unit: record.u,
    address: record.a,
    postal: record.p,
    area: record.ar || "Singapore",
    lat: record.la,
    lng: record.ln,
    pricePax: record.px,
    priceSymbol: record.t,
    categories: record.c,
    rating: record.r,
    hoursSchedule: record.h || hoursInfo.todayHours,
    todayHours: hoursInfo.todayHours,
    openStatusText: hoursInfo.openStatusText,
    isOpenNow: hoursInfo.isOpenNow,
    phone: record.ph,
    website: record.w,
    isHalal,
    isVegetarian,
    isSupper,
    isHawker,
    capsuleColor: pickCapsuleColor(record.t, record.r, isHawker),
    travel,
    receiptNo: `BLK888-${receiptSuffix}`,
    issuedAtSgt: formattedSgt,
  };
}

export function rollFromDataset(params: {
  eateries: CompactEateryRecord[];
  lat: number;
  lng: number;
  filters: GachaFilters;
  excludeIds: string[];
}): GachaRollResponse {
  const { eateries, lat, lng, filters, excludeIds } = params;
  const modeSpec = TRANSPORT_MODE_SPEC[filters.transportMode];

  const allInRadius = filterSingaporeEateries({
    eateries,
    lat,
    lng,
    filters,
  });

  if (allInRadius.length === 0) {
    throw new Error(
      `0 eateries matched inside ${modeSpec.shortLabel} with your exact filters. Try toggling off "Open Right Now" / dietary filters, or switch to ${
        filters.transportMode === "walk_near"
          ? "1 km Walk"
          : filters.transportMode === "walk_1km"
          ? "Bus / MRT (1–3 km)"
          : "Taxi / Grab (2–8 km)"
      }!`
    );
  }

  // For Bus or Taxi modes, prefer places beyond immediate walking range if available so it matches the transport choice
  const preferredRing =
    modeSpec.preferredMinMeters > 0
      ? allInRadius.filter(
          (m) => m.travel.roadMeters >= modeSpec.preferredMinMeters
        )
      : allInRadius;

  const pool = preferredRing.length > 0 ? preferredRing : allInRadius;

  const excludeSet = new Set(excludeIds);
  let unseen = pool.filter((m) => !excludeSet.has(m.record.id));
  let cycleReset = false;
  if (unseen.length === 0) {
    unseen = pool;
    cycleReset = excludeIds.length > 0;
  }

  const chosen = unseen[Math.floor(Math.random() * unseen.length)];
  const receipt = buildReceiptFromRecord(chosen);

  return {
    receipt,
    totalMatchingInRadius: allInRadius.length,
    source: "sg_full_dataset",
    cycleReset,
  };
}
