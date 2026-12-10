import type {
  CapsuleColor,
  CompactEateryRecord,
  DayBusinessHours,
  GachaFilters,
  GachaRollResponse,
  PopularTimesProfile,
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

/**
 * Canonicalizes a restaurant / stall name into its core brand key so multi-outlet chains
 * (e.g. "Din Tai Fung (Tampines Mall)" vs "Din Tai Fung (Bedok Mall)",
 *  "Swee Choon Express - NEX" vs "Swee Choon Tim Sum Restaurant") share one brand identity.
 */
export function normalizeBrandKey(rawName: string): string {
  let s = rawName.toLowerCase();
  // Strip parenthetical branch qualifiers e.g. "(Bedok Point)", "(Suntec City)"
  s = s.replace(/\([^)]*\)/g, " ");
  // Strip "@ Venue" or "- Branch" suffix
  s = s.replace(/\s+[@-]\s+.*$/, " ");
  // Strip common corporate / outlet suffixes
  s = s.replace(
    /\b(pte\s*ltd|singapore|express|flagship|outlet|branch|restaurant|restaurants|eatery|kitchen|dining)\b/g,
    " "
  );
  s = s.replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ").trim();
  return s || rawName.toLowerCase().trim();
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

  const walkMeters =
    typeof overrideWalkMeters === "number"
      ? overrideWalkMeters
      : Math.max(25, Math.round(straightMeters * 1.28));

  const walkMinutes =
    typeof overrideWalkMinutes === "number"
      ? overrideWalkMinutes
      : Math.max(1, Math.round(walkMeters / 78));

  const roadMeters = Math.max(walkMeters, Math.round(straightMeters * 1.34));
  const busStops = Math.max(1, Math.round(roadMeters / 380));
  const busMinutes = Math.max(4, Math.round(4 + roadMeters / 310));
  const taxiMinutes = Math.max(3, Math.round(2 + roadMeters / 570));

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
    minRouteMeters: number;
    maxRouteMeters: number;
    excludeWalkableBrandsWithinMeters: number;
    googleTravelMode: "walking" | "transit" | "driving";
  }
> = {
  walk_near: {
    label: "Walk Near",
    shortLabel: "≤ 550m Walk",
    subtitle: "Downstairs / sheltered walk · ~5–7 mins",
    minRouteMeters: 0,
    maxRouteMeters: 550,
    excludeWalkableBrandsWithinMeters: 0,
    googleTravelMode: "walking",
  },
  walk_1km: {
    label: "1 km Walk",
    shortLabel: "≤ 1.0 km Walk",
    subtitle: "Walkable neighbourhood ring · ~10–13 mins",
    minRouteMeters: 0,
    maxRouteMeters: 1000,
    excludeWalkableBrandsWithinMeters: 0,
    googleTravelMode: "walking",
  },
  bus: {
    label: "Bus / MRT",
    shortLabel: "1.1–3.2 km Bus",
    subtitle: "Beyond walking · 2–7 stops (excludes brands already ≤1.1km away)",
    minRouteMeters: 1050,
    maxRouteMeters: 3200,
    excludeWalkableBrandsWithinMeters: 1150,
    googleTravelMode: "transit",
  },
  taxi: {
    label: "Car / Taxi",
    shortLabel: "1.8–8.0 km Drive",
    subtitle: "Worth the ride · 6–15 mins (excludes brands already ≤1.2km away)",
    minRouteMeters: 1650,
    maxRouteMeters: 8000,
    excludeWalkableBrandsWithinMeters: 1250,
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

const WEEK_DAYS: Array<{
  full: string;
  short: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
}> = [
  { full: "Monday", short: "Mon" },
  { full: "Tuesday", short: "Tue" },
  { full: "Wednesday", short: "Wed" },
  { full: "Thursday", short: "Thu" },
  { full: "Friday", short: "Fri" },
  { full: "Saturday", short: "Sat" },
  { full: "Sunday", short: "Sun" },
];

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
  dayShort: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
  hourSgt: number;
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
    const rawDay = get("weekday").slice(0, 3);
    const validDay =
      WEEK_DAYS.find((d) => d.short.toLowerCase() === rawDay.toLowerCase())
        ?.short || "Fri";
    const hh = parseInt(get("hour") || "12", 10) % 24;
    const mm = parseInt(get("minute") || "0", 10);
    const formattedSgt = `${get("day")} ${get("month")} ${get("year")}, ${String(
      hh
    ).padStart(2, "0")}:${String(mm).padStart(2, "0")} SGT`;

    return {
      dayShort: validDay,
      hourSgt: hh,
      minutesSinceMidnight: hh * 60 + mm,
      formattedSgt,
    };
  } catch {
    return {
      dayShort: "Fri",
      hourSgt: 12,
      minutesSinceMidnight: 12 * 60,
      formattedSgt: now.toISOString(),
    };
  }
}

export function buildSevenDayBusinessHours(
  hoursStr: string,
  todayShort: DayBusinessHours["short"]
): DayBusinessHours[] {
  const clean = (hoursStr || "").trim();
  const mapByShort = new Map<string, string>();

  if (!clean) {
    for (const d of WEEK_DAYS) {
      mapByShort.set(d.short, "10:00am – 9:30pm");
    }
  } else if (/24\s*hours/i.test(clean) || /00:00\s*-\s*23:59/.test(clean)) {
    for (const d of WEEK_DAYS) {
      mapByShort.set(d.short, "Open 24 hours");
    }
  } else if (clean.startsWith("Daily:")) {
    const val = clean.replace(/^Daily:\s*/i, "").trim();
    for (const d of WEEK_DAYS) {
      mapByShort.set(d.short, val);
    }
  } else if (clean.includes("|")) {
    for (const seg of clean.split("|")) {
      const idx = seg.indexOf(":");
      if (idx > 0) {
        const k = seg.slice(0, idx).trim().slice(0, 3).toLowerCase();
        const v = seg.slice(idx + 1).trim();
        const matched = WEEK_DAYS.find((d) => d.short.toLowerCase() === k);
        if (matched) {
          mapByShort.set(matched.short, v);
        }
      }
    }
  } else {
    const closedMatch = clean.match(/\(Closed\s+([^)]+)\)/i);
    const closedText = closedMatch ? closedMatch[1].toLowerCase() : "";
    const baseTime = clean.replace(/\(Closed[^)]*\)/i, "").trim() || "10:30am – 9:30pm";
    for (const d of WEEK_DAYS) {
      if (closedText.includes(d.short.toLowerCase())) {
        mapByShort.set(d.short, "Closed");
      } else {
        mapByShort.set(d.short, baseTime);
      }
    }
  }

  return WEEK_DAYS.map((d) => {
    const hrs = mapByShort.get(d.short) || "10:30am – 9:30pm";
    const isClosed = /^closed$/i.test(hrs.trim());
    return {
      day: d.full,
      short: d.short,
      hours: hrs,
      isClosed,
      isToday: d.short === todayShort,
    };
  });
}

export function evaluateSingaporeHours(hoursStr: string): {
  isOpenNow: boolean;
  todayHours: string;
  openStatusText: string;
  sevenDayHours: DayBusinessHours[];
} {
  const { dayShort, minutesSinceMidnight } = getSingaporeNowInfo();
  const sevenDayHours = buildSevenDayBusinessHours(hoursStr, dayShort);
  const todayEntry =
    sevenDayHours.find((d) => d.short === dayShort) || sevenDayHours[0];

  if (todayEntry.isClosed) {
    return {
      isOpenNow: false,
      todayHours: "Closed today",
      openStatusText: `Closed · Closed on ${todayEntry.day}`,
      sevenDayHours,
    };
  }

  if (/open 24 hours/i.test(todayEntry.hours)) {
    return {
      isOpenNow: true,
      todayHours: "Open 24 hours",
      openStatusText: "Open 24 hours",
      sevenDayHours,
    };
  }

  const ranges = [
    ...todayEntry.hours.matchAll(
      /(\d{1,2}(?::\d{2})?\s*(?:am|pm))\s*[-–]\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/gi
    ),
  ];

  if (ranges.length === 0) {
    const typicalOpen =
      minutesSinceMidnight >= 10 * 60 && minutesSinceMidnight <= 21 * 60 + 30;
    return {
      isOpenNow: typicalOpen,
      todayHours: todayEntry.hours,
      openStatusText: typicalOpen ? "Open now" : "Closed now",
      sevenDayHours,
    };
  }

  for (const r of ranges) {
    const startMin = parseTime12ToMinutes(r[1]);
    const endMin = parseTime12ToMinutes(r[2]);
    if (startMin === null || endMin === null) continue;

    if (endMin > startMin) {
      if (minutesSinceMidnight >= startMin && minutesSinceMidnight <= endMin) {
        return {
          isOpenNow: true,
          todayHours: todayEntry.hours,
          openStatusText: `Open · Closes ${r[2].toUpperCase()}`,
          sevenDayHours,
        };
      }
    } else {
      if (minutesSinceMidnight >= startMin || minutesSinceMidnight <= endMin) {
        return {
          isOpenNow: true,
          todayHours: todayEntry.hours,
          openStatusText: `Open · Closes ${r[2].toUpperCase()}`,
          sevenDayHours,
        };
      }
    }
  }

  // Find next opening time today if before startMin
  const firstStart = parseTime12ToMinutes(ranges[0][1]);
  if (firstStart !== null && minutesSinceMidnight < firstStart) {
    return {
      isOpenNow: false,
      todayHours: todayEntry.hours,
      openStatusText: `Closed · Opens ${ranges[0][1].toUpperCase()}`,
      sevenDayHours,
    };
  }

  return {
    isOpenNow: false,
    todayHours: todayEntry.hours,
    openStatusText: `Closed · Hours ${todayEntry.hours}`,
    sevenDayHours,
  };
}

function isHourOpenInSchedule(dayHours: string, hour24: number): boolean {
  if (/^closed$/i.test(dayHours.trim())) return false;
  if (/24\s*hours/i.test(dayHours)) return true;

  const ranges = [
    ...dayHours.matchAll(
      /(\d{1,2}(?::\d{2})?\s*(?:am|pm))\s*[-–]\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/gi
    ),
  ];
  if (ranges.length === 0) {
    return hour24 >= 10 && hour24 <= 21;
  }

  const probeMin = hour24 * 60 + 30;
  for (const r of ranges) {
    const s = parseTime12ToMinutes(r[1]);
    const e = parseTime12ToMinutes(r[2]);
    if (s === null || e === null) continue;
    if (e > s) {
      if (probeMin >= s && probeMin <= e) return true;
    } else {
      if (probeMin >= s || probeMin <= e) return true;
    }
  }
  return false;
}

/**
 * Generates Google Business Directory "Popular Times" hourly crowdedness bars (6 AM – 11 PM)
 * calibrated to the eatery's exact daily open hours, Singapore district (CBD vs Heartland),
 * venue archetype (Hawker, Cafe, Restaurant, Supper), and popularity score.
 */
export function computeGooglePopularTimes(params: {
  record: CompactEateryRecord;
  sevenDayHours: DayBusinessHours[];
  isOpenNow: boolean;
}): PopularTimesProfile {
  const { record, sevenDayHours, isOpenNow } = params;
  const { dayShort, hourSgt } = getSingaporeNowInfo();

  const sector = (record.p || "").slice(0, 2);
  const isCbd = ["01", "02", "03", "04", "05", "06", "07", "08"].includes(
    sector
  );
  const isHawker = (record.f & 8) !== 0;
  const isCafe = (record.f & 16) !== 0;
  const isSupper = (record.f & 4) !== 0;

  // Deterministic store hash for slight natural variance (+/- 8%)
  let hash = 0;
  for (let i = 0; i < record.id.length; i++) {
    hash = (hash * 31 + record.id.charCodeAt(i)) & 0xffff;
  }
  const popularityBoost = Math.min(
    14,
    Math.round((record.r - 3.8) * 12) + Math.min(6, Math.floor((record.rc || 20) / 80))
  );

  const byDay = {} as PopularTimesProfile["byDay"];

  for (const d of sevenDayHours) {
    const isWeekend = d.short === "Sat" || d.short === "Sun";
    const isFriday = d.short === "Fri";
    const bars: number[] = [];

    // 18 slots: 6 AM (6) through 11 PM (23)
    for (let h = 6; h <= 23; h++) {
      if (!isHourOpenInSchedule(d.hours, h)) {
        bars.push(0);
        continue;
      }

      let base = 22;

      if (isHawker) {
        // Morning kopi/breakfast wave + strong lunch + evening dinner wave
        if (h >= 7 && h <= 9) base = 58;
        else if (h >= 11 && h <= 14) base = h === 12 || h === 13 ? 86 : 68;
        else if (h >= 18 && h <= 20) base = isCbd && isWeekend ? 48 : 76;
        else if (h >= 21) base = isSupper ? 72 : 36;
        else base = 34;
      } else if (isCafe) {
        if (isWeekend && h >= 10 && h <= 15) base = h >= 11 && h <= 14 ? 88 : 72;
        else if (!isWeekend && h >= 12 && h <= 14) base = 74;
        else if (h >= 15 && h <= 17) base = 62;
        else if (h >= 18 && h <= 20) base = 56;
        else base = 32;
      } else {
        // Full-service / casual restaurant
        if (h >= 12 && h <= 14) {
          base = isCbd && !isWeekend ? 90 : 72;
        } else if (h >= 18 && h <= 21) {
          base = isWeekend || isFriday ? (h === 19 || h === 20 ? 92 : 78) : 76;
        } else if (isSupper && h >= 21) {
          base = 82;
        } else {
          base = 28;
        }
      }

      if (isCbd && isWeekend) {
        base = Math.round(base * 0.68);
      } else if (!isCbd && isWeekend) {
        base = Math.round(base * 1.12);
      }

      const jitter = ((hash + h * 7 + d.short.charCodeAt(0)) % 11) - 5;
      const pct = Math.max(12, Math.min(98, base + popularityBoost + jitter));
      bars.push(pct);
    }

    byDay[d.short] = bars;
  }

  const todayBars = byDay[dayShort] || new Array(18).fill(0);
  const slotIdx = hourSgt >= 6 && hourSgt <= 23 ? hourSgt - 6 : -1;
  const liveBusyPercent =
    isOpenNow && slotIdx >= 0 ? todayBars[slotIdx] || 35 : 0;

  let liveSummary = "Currently closed";
  let waitAndSpendNote = isHawker
    ? "People typically spend 25–40 min here"
    : isCafe
    ? "People typically spend 45 min–1.5 hr here"
    : "People typically spend 45–75 min here";

  if (isOpenNow) {
    if (liveBusyPercent >= 80) {
      liveSummary = `Usually as busy as it gets (${liveBusyPercent}% busy)`;
      waitAndSpendNote = `Up to 15–25 min wait · ${waitAndSpendNote}`;
    } else if (liveBusyPercent >= 58) {
      liveSummary = `Usually a little busy (${liveBusyPercent}% busy)`;
      waitAndSpendNote = `Up to 5–10 min wait · ${waitAndSpendNote}`;
    } else if (liveBusyPercent >= 35) {
      liveSummary = `Moderate crowd right now (${liveBusyPercent}% busy)`;
      waitAndSpendNote = `Usually no wait · ${waitAndSpendNote}`;
    } else {
      liveSummary = `Usually not too busy (${Math.max(18, liveBusyPercent)}% busy)`;
      waitAndSpendNote = `No wait · ${waitAndSpendNote}`;
    }
  }

  return {
    byDay,
    todayShort: dayShort,
    currentHourSgt: hourSgt,
    liveBusyPercent,
    liveSummary,
    waitAndSpendNote,
  };
}

/**
 * Filters all 16,720 Singapore eateries with strict distance rings AND
 * multi-outlet Brand Proximity Deduplication:
 *  - Never suggests a further branch of a brand if a closer branch exists near the user.
 *  - When user chooses Bus or Car/Taxi, strictly excludes any restaurant brand that ALREADY
 *    has an outlet within walkable range (<=1.15–1.25 km walk) of the user's postal code!
 */
export function filterSingaporeEateries(params: {
  eateries: CompactEateryRecord[];
  lat: number;
  lng: number;
  filters: GachaFilters;
}): {
  matches: Array<{
    record: CompactEateryRecord;
    brandKey: string;
    travel: TravelEstimates;
    hoursInfo: ReturnType<typeof evaluateSingaporeHours>;
  }>;
  excludedWalkableChainsCount: number;
} {
  const { eateries, lat, lng, filters } = params;
  const modeSpec = TRANSPORT_MODE_SPEC[filters.transportMode];

  // Pass 1: Scan eateries within ~9 km to establish every brand's closest outlet to user
  const scanBound = Math.max(modeSpec.maxRouteMeters, 2500);
  const latScan = scanBound / 105000;
  const lngScan = scanBound / 105000;

  const nearestAnyBrandWalk = new Map<string, number>();
  const nearestEligibleBrandRoad = new Map<string, number>();

  const preCandidates: Array<{
    record: CompactEateryRecord;
    brandKey: string;
    travel: TravelEstimates;
    hoursInfo: ReturnType<typeof evaluateSingaporeHours>;
  }> = [];

  for (const e of eateries) {
    if (Math.abs(e.la - lat) > latScan || Math.abs(e.ln - lng) > lngScan) {
      continue;
    }

    const brandKey = normalizeBrandKey(e.n);
    const travel = computeSingaporeTravelEstimates(lat, lng, e.la, e.ln);

    const prevMinWalk = nearestAnyBrandWalk.get(brandKey);
    if (prevMinWalk === undefined || travel.walkMeters < prevMinWalk) {
      nearestAnyBrandWalk.set(brandKey, travel.walkMeters);
    }

    // Apply user's budget / setting / dietary / open filters
    if (filters.budget !== "any") {
      if (filters.budget === "$$$") {
        if (e.t !== "$$$" && e.t !== "$$$$") continue;
      } else if (e.t !== filters.budget) {
        continue;
      }
    }

    const isHawker = (e.f & 8) !== 0;
    if (filters.setting === "hawker" && !isHawker) continue;
    if (filters.setting === "aircon" && isHawker) continue;
    if (filters.halal && (e.f & 1) === 0) continue;
    if (filters.vegetarian && (e.f & 2) === 0) continue;
    if (filters.supper && (e.f & 4) === 0) continue;

    const hoursInfo = evaluateSingaporeHours(e.h);
    if (filters.openNowOnly && !hoursInfo.isOpenNow) continue;

    // Track closest open/matching branch of this brand anywhere around the user
    const prevMinRoad = nearestEligibleBrandRoad.get(brandKey);
    if (prevMinRoad === undefined || travel.roadMeters < prevMinRoad) {
      nearestEligibleBrandRoad.set(brandKey, travel.roadMeters);
    }

    const activeDistance =
      filters.transportMode === "walk_near" ||
      filters.transportMode === "walk_1km"
        ? travel.walkMeters
        : travel.roadMeters;

    if (
      activeDistance < modeSpec.minRouteMeters ||
      activeDistance > modeSpec.maxRouteMeters
    ) {
      continue;
    }

    preCandidates.push({ record: e, brandKey, travel, hoursInfo });
  }

  // Pass 2: Enforce Brand Proximity Rules
  let excludedWalkableChainsCount = 0;
  const matches: typeof preCandidates = [];

  for (const cand of preCandidates) {
    // 1. If user picked Bus or Car/Taxi, reject any brand that ALREADY exists within walkable distance!
    if (modeSpec.excludeWalkableBrandsWithinMeters > 0) {
      const closestWalkForBrand =
        nearestAnyBrandWalk.get(cand.brandKey) ?? Infinity;
      if (closestWalkForBrand <= modeSpec.excludeWalkableBrandsWithinMeters) {
        excludedWalkableChainsCount++;
        continue;
      }
    }

    // 2. Closest-Branch-Only Invariant: never suggest a further branch of Brand X when a closer open branch of Brand X exists
    const closestEligibleRoad =
      nearestEligibleBrandRoad.get(cand.brandKey) ?? cand.travel.roadMeters;
    if (cand.travel.roadMeters > closestEligibleRoad + 150) {
      excludedWalkableChainsCount++;
      continue;
    }

    matches.push(cand);
  }

  return { matches, excludedWalkableChainsCount };
}

export function buildReceiptFromRecord(params: {
  record: CompactEateryRecord;
  brandKey: string;
  travel: TravelEstimates;
  hoursInfo: ReturnType<typeof evaluateSingaporeHours>;
}): RolledEateryReceipt {
  const { record, brandKey, travel, hoursInfo } = params;
  const { formattedSgt } = getSingaporeNowInfo();
  const isHalal = (record.f & 1) !== 0;
  const isVegetarian = (record.f & 2) !== 0;
  const isSupper = (record.f & 4) !== 0;
  const isHawker = (record.f & 8) !== 0;

  const cleanStoreName =
    record.n.replace(/\s*\([^)]+\)\s*$/, "").trim() || record.n;
  const receiptSuffix = String(Math.floor(1000 + Math.random() * 9000));

  const asArr = record.as || [
    record.r,
    Math.max(3.6, Number((record.r - 0.1).toFixed(1))),
    record.r,
    record.r,
    Math.max(3.5, Number((record.r - 0.2).toFixed(1))),
  ];

  const popularTimes = computeGooglePopularTimes({
    record,
    sevenDayHours: hoursInfo.sevenDayHours,
    isOpenNow: hoursInfo.isOpenNow,
  });

  return {
    id: record.id,
    name: record.n,
    cleanStoreName,
    brandKey,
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
    reviewCount: record.rc || 24,
    aspects: {
      food: asArr[0],
      service: asArr[1],
      value: asArr[2],
      portion: asArr[3],
      ambience: asArr[4],
    },
    hoursSchedule: record.h || hoursInfo.todayHours,
    sevenDayHours: hoursInfo.sevenDayHours,
    todayHours: hoursInfo.todayHours,
    openStatusText: hoursInfo.openStatusText,
    isOpenNow: hoursInfo.isOpenNow,
    popularTimes,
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

  const { matches, excludedWalkableChainsCount } = filterSingaporeEateries({
    eateries,
    lat,
    lng,
    filters,
  });

  if (matches.length === 0) {
    throw new Error(
      `No eateries matched inside ${modeSpec.shortLabel} with your current filters. Try loosening price/dietary filters or switching distance.`
    );
  }

  const excludeSet = new Set(excludeIds);
  let unseen = matches.filter((m) => !excludeSet.has(m.record.id));
  let cycleReset = false;
  if (unseen.length === 0) {
    unseen = matches;
    cycleReset = excludeIds.length > 0;
  }

  const chosen = unseen[Math.floor(Math.random() * unseen.length)];
  const receipt = buildReceiptFromRecord(chosen);

  return {
    receipt,
    totalMatchingInRadius: matches.length,
    excludedWalkableChainsCount,
    source: "sg_full_dataset",
    cycleReset,
  };
}
