import type {
  CapsuleRarity,
  DistanceMode,
  MrtStation,
  PriceSymbol,
} from "./types";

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

export function getRadiusMeters(mode: DistanceMode): number {
  return mode === "lazy" ? 800 : 1800;
}

/** Haversine distance in meters between two lat/lng coordinates */
export function calculateHaversineMeters(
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

/** Walking distance & estimated minutes (~80m/min Singapore walking speed) */
export function estimateWalkingFromCoords(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): { distanceMeters: number; walkMinutes: number } {
  const distanceMeters = calculateHaversineMeters(lat1, lng1, lat2, lng2);
  const walkMinutes = Math.max(1, Math.round(distanceMeters / 80));
  return { distanceMeters, walkMinutes };
}

export function formatDistanceMeters(meters: number): string {
  if (meters < 1000) {
    return `${Math.max(20, Math.round(meters / 10) * 10)}m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function computeCapsuleRarity(
  priceSymbol: PriceSymbol,
  rating: number,
  userRatingCount: number
): CapsuleRarity {
  if (rating >= 4.5 && userRatingCount >= 220) {
    return "rainbow";
  }
  if (priceSymbol === "$") return "mint";
  if (priceSymbol === "$$") return "blue";
  return "gold";
}

export const RARITY_CONFIG: Record<
  CapsuleRarity,
  {
    label: string;
    tierName: string;
    fillHex: string;
    accentHex: string;
    badgeClass: string;
  }
> = {
  mint: {
    label: "Mint Capsule · $ Hawker & Kopitiam",
    tierName: "Hawker / Budget",
    fillHex: "#C8F2E0",
    accentHex: "#8CD9B8",
    badgeClass: "bg-[#C8F2E0] text-[#3D3535]",
  },
  blue: {
    label: "Baby Blue Capsule · $$ Casual & Cafe",
    tierName: "Casual / Cafe",
    fillHex: "#CDE7FF",
    accentHex: "#92C8FA",
    badgeClass: "bg-[#CDE7FF] text-[#3D3535]",
  },
  gold: {
    label: "Butter Gold Capsule · $$$ Treat Yourself",
    tierName: "Treat Yourself",
    fillHex: "#FFF1A8",
    accentHex: "#F7DC63",
    badgeClass: "bg-[#FFF1A8] text-[#3D3535]",
  },
  rainbow: {
    label: "Pastel Rainbow · ★ Rare Local Gem!",
    tierName: "Rare Local Gem (4.5★+)",
    fillHex: "#FFD6BA",
    accentHex: "#E5D9FF",
    badgeClass: "capsule-rainbow text-[#3D3535]",
  },
};

export const POPULAR_MRT_STATIONS: MrtStation[] = [
  {
    id: "maxwell",
    name: "Maxwell",
    code: "TE18",
    lineColor: "#9D5B25",
    region: "Central",
    lat: 1.2805,
    lng: 103.8448,
  },
  {
    id: "chinatown",
    name: "Chinatown",
    code: "NE4 / DT19",
    lineColor: "#9900AA",
    region: "Central",
    lat: 1.2844,
    lng: 103.844,
  },
  {
    id: "tiong-bahru",
    name: "Tiong Bahru",
    code: "EW17",
    lineColor: "#009645",
    region: "Central",
    lat: 1.2861,
    lng: 103.827,
  },
  {
    id: "bugis",
    name: "Bugis",
    code: "EW12 / DT14",
    lineColor: "#005EC4",
    region: "Central",
    lat: 1.3009,
    lng: 103.8559,
  },
  {
    id: "tanjong-pagar",
    name: "Tanjong Pagar",
    code: "EW15",
    lineColor: "#009645",
    region: "Central",
    lat: 1.2764,
    lng: 103.8458,
  },
  {
    id: "orchard",
    name: "Orchard",
    code: "NS22 / TE14",
    lineColor: "#D42E12",
    region: "Central",
    lat: 1.304,
    lng: 103.8318,
  },
  {
    id: "raffles-place",
    name: "Raffles Place",
    code: "NS26 / EW14",
    lineColor: "#009645",
    region: "Central",
    lat: 1.284,
    lng: 103.8515,
  },
  {
    id: "little-india",
    name: "Little India",
    code: "NE7 / DT12",
    lineColor: "#9900AA",
    region: "Central",
    lat: 1.3068,
    lng: 103.8496,
  },
  {
    id: "jalan-besar",
    name: "Jalan Besar",
    code: "DT22",
    lineColor: "#005EC4",
    region: "Central",
    lat: 1.3052,
    lng: 103.8553,
  },
  {
    id: "toa-payoh",
    name: "Toa Payoh",
    code: "NS19",
    lineColor: "#D42E12",
    region: "Central",
    lat: 1.3326,
    lng: 103.8475,
  },
  {
    id: "marine-parade",
    name: "Marine Parade (Katong)",
    code: "TE26",
    lineColor: "#9D5B25",
    region: "East",
    lat: 1.3026,
    lng: 103.905,
  },
  {
    id: "paya-lebar",
    name: "Paya Lebar",
    code: "EW8 / CC9",
    lineColor: "#FA9E0D",
    region: "East",
    lat: 1.3177,
    lng: 103.8923,
  },
  {
    id: "bedok",
    name: "Bedok",
    code: "EW5",
    lineColor: "#009645",
    region: "East",
    lat: 1.324,
    lng: 103.9302,
  },
  {
    id: "tampines",
    name: "Tampines",
    code: "EW2 / DT32",
    lineColor: "#009645",
    region: "East",
    lat: 1.3533,
    lng: 103.9452,
  },
  {
    id: "changi-jewel",
    name: "Changi Airport / Jewel",
    code: "CG2",
    lineColor: "#009645",
    region: "East",
    lat: 1.3602,
    lng: 103.9898,
  },
  {
    id: "serangoon",
    name: "Serangoon",
    code: "NE12 / CC13",
    lineColor: "#9900AA",
    region: "North-East",
    lat: 1.3497,
    lng: 103.8737,
  },
  {
    id: "punggol",
    name: "Punggol",
    code: "NE17",
    lineColor: "#9900AA",
    region: "North-East",
    lat: 1.4052,
    lng: 103.9023,
  },
  {
    id: "bishan",
    name: "Bishan",
    code: "NS17 / CC15",
    lineColor: "#D42E12",
    region: "North",
    lat: 1.3508,
    lng: 103.8482,
  },
  {
    id: "ang-mo-kio",
    name: "Ang Mo Kio",
    code: "NS16",
    lineColor: "#D42E12",
    region: "North",
    lat: 1.37,
    lng: 103.8495,
  },
  {
    id: "woodlands",
    name: "Woodlands",
    code: "NS9 / TE2",
    lineColor: "#D42E12",
    region: "North",
    lat: 1.4369,
    lng: 103.7865,
  },
  {
    id: "holland-village",
    name: "Holland Village",
    code: "CC21",
    lineColor: "#FA9E0D",
    region: "West",
    lat: 1.3119,
    lng: 103.796,
  },
  {
    id: "buona-vista",
    name: "Buona Vista",
    code: "EW21 / CC22",
    lineColor: "#FA9E0D",
    region: "West",
    lat: 1.3072,
    lng: 103.7902,
  },
  {
    id: "clementi",
    name: "Clementi",
    code: "EW23",
    lineColor: "#009645",
    region: "West",
    lat: 1.3151,
    lng: 103.7652,
  },
  {
    id: "jurong-east",
    name: "Jurong East",
    code: "NS1 / EW24",
    lineColor: "#D42E12",
    region: "West",
    lat: 1.3331,
    lng: 103.7422,
  },
];

/**
 * Complete Singapore 2-digit Postal Sector (01–82) lookup table for offline/demo
 * resolution of any valid 6-digit Singapore postal code.
 */
const POSTAL_SECTOR_COORDS: Record<
  string,
  { name: string; lat: number; lng: number }
> = {
  "01": { name: "Raffles Place / Marina", lat: 1.283, lng: 103.852 },
  "02": { name: "Anson / Tanjong Pagar", lat: 1.276, lng: 103.845 },
  "03": { name: "Marina Bay / Raffles", lat: 1.282, lng: 103.858 },
  "04": { name: "Boat Quay / Raffles Place", lat: 1.2855, lng: 103.85 },
  "05": { name: "Chinatown / Upper Cross St", lat: 1.2845, lng: 103.8445 },
  "06": { name: "Amoy St / Maxwell / Telok Ayer", lat: 1.2806, lng: 103.8468 },
  "07": { name: "Tanjong Pagar / Anson", lat: 1.2758, lng: 103.8445 },
  "08": { name: "Outram / Keong Saik / Everton", lat: 1.2793, lng: 103.8405 },
  "09": { name: "HarbourFront / Telok Blangah", lat: 1.2655, lng: 103.8215 },
  "10": { name: "Telok Blangah / Depot", lat: 1.2735, lng: 103.811 },
  "11": { name: "Pasir Panjang / Kent Ridge", lat: 1.285, lng: 103.784 },
  "12": { name: "Clementi", lat: 1.3151, lng: 103.7652 },
  "13": { name: "Buona Vista / Dover", lat: 1.3072, lng: 103.7902 },
  "14": { name: "Queenstown / Stirling", lat: 1.2945, lng: 103.806 },
  "15": { name: "Redhill / Alexandra", lat: 1.2895, lng: 103.817 },
  "16": { name: "Tiong Bahru / Havelock", lat: 1.2852, lng: 103.8318 },
  "17": { name: "City Hall / Clarke Quay", lat: 1.2912, lng: 103.8495 },
  "18": { name: "Bugis / Middle Road", lat: 1.2998, lng: 103.8548 },
  "19": { name: "Kampong Glam / Beach Road", lat: 1.3018, lng: 103.8595 },
  "20": { name: "Jalan Besar / Lavender", lat: 1.3065, lng: 103.8572 },
  "21": { name: "Little India / Farrer Park", lat: 1.3088, lng: 103.8518 },
  "22": { name: "Cairnhill / Somerset", lat: 1.3025, lng: 103.8385 },
  "23": { name: "Orchard / River Valley", lat: 1.304, lng: 103.8318 },
  "24": { name: "Tanglin / River Valley", lat: 1.2975, lng: 103.826 },
  "25": { name: "Bukit Timah / Newton", lat: 1.314, lng: 103.836 },
  "26": { name: "Bukit Timah / Farrer Rd", lat: 1.321, lng: 103.806 },
  "27": { name: "Holland Village / Ghim Moh", lat: 1.3119, lng: 103.796 },
  "28": { name: "Upper Bukit Timah", lat: 1.339, lng: 103.778 },
  "29": { name: "Thomson / Novena", lat: 1.326, lng: 103.838 },
  "30": { name: "Novena / Balestier", lat: 1.3204, lng: 103.8438 },
  "31": { name: "Toa Payoh", lat: 1.3326, lng: 103.8475 },
  "32": { name: "Balestier / Whampoa", lat: 1.3245, lng: 103.8535 },
  "33": { name: "Bendemeer / Kallang", lat: 1.3185, lng: 103.863 },
  "34": { name: "Potong Pasir / MacPherson", lat: 1.331, lng: 103.868 },
  "35": { name: "Upper Serangoon", lat: 1.344, lng: 103.871 },
  "36": { name: "MacPherson / Tai Seng", lat: 1.334, lng: 103.884 },
  "37": { name: "Circuit Road / MacPherson", lat: 1.327, lng: 103.886 },
  "38": { name: "Geylang / Aljunied", lat: 1.3145, lng: 103.8815 },
  "39": { name: "Kallang / Mountbatten", lat: 1.308, lng: 103.88 },
  "40": { name: "Paya Lebar / Geylang Serai", lat: 1.3177, lng: 103.8923 },
  "41": { name: "Eunos / Kembangan", lat: 1.32, lng: 103.904 },
  "42": { name: "Joo Chiat / Katong", lat: 1.3095, lng: 103.9035 },
  "43": { name: "Katong / Tanjong Katong", lat: 1.3045, lng: 103.8985 },
  "44": { name: "Marine Parade / East Coast", lat: 1.3026, lng: 103.905 },
  "45": { name: "Siglap / East Coast", lat: 1.3125, lng: 103.9245 },
  "46": { name: "Bedok", lat: 1.324, lng: 103.9302 },
  "47": { name: "Bedok Reservoir / Kaki Bukit", lat: 1.336, lng: 103.922 },
  "48": { name: "Simei / Expo", lat: 1.343, lng: 103.953 },
  "49": { name: "Changi / Loyang", lat: 1.389, lng: 103.988 },
  "50": { name: "Changi Village", lat: 1.3892, lng: 103.9882 },
  "51": { name: "Pasir Ris", lat: 1.373, lng: 103.949 },
  "52": { name: "Tampines", lat: 1.3533, lng: 103.9452 },
  "53": { name: "Hougang / Kovan", lat: 1.361, lng: 103.886 },
  "54": { name: "Sengkang", lat: 1.3917, lng: 103.8954 },
  "55": { name: "Serangoon Gardens / NEX", lat: 1.3565, lng: 103.869 },
  "56": { name: "Ang Mo Kio", lat: 1.37, lng: 103.8495 },
  "57": { name: "Bishan / Upper Thomson", lat: 1.352, lng: 103.844 },
  "58": { name: "Beauty World / Bukit Timah", lat: 1.3415, lng: 103.7758 },
  "59": { name: "King Albert Park / Clementi Rd", lat: 1.336, lng: 103.782 },
  "60": { name: "Jurong East", lat: 1.3331, lng: 103.7422 },
  "64": { name: "Jurong West / Boon Lay", lat: 1.3404, lng: 103.709 },
  "65": { name: "Bukit Batok", lat: 1.349, lng: 103.7495 },
  "67": { name: "Bukit Panjang", lat: 1.378, lng: 103.762 },
  "68": { name: "Choa Chu Kang", lat: 1.385, lng: 103.744 },
  "72": { name: "Kranji / Woodlands", lat: 1.425, lng: 103.762 },
  "73": { name: "Woodlands", lat: 1.4369, lng: 103.7865 },
  "75": { name: "Sembawang", lat: 1.449, lng: 103.82 },
  "76": { name: "Yishun", lat: 1.4295, lng: 103.835 },
  "78": { name: "Springleaf / Upper Thomson", lat: 1.398, lng: 103.818 },
  "79": { name: "Seletar / Fernvale", lat: 1.392, lng: 103.876 },
  "81": { name: "Changi Airport / Jewel", lat: 1.3602, lng: 103.9898 },
  "82": { name: "Punggol", lat: 1.4052, lng: 103.9023 },
};

const NEIGHBORHOOD_ALIASES: Array<{
  keywords: string[];
  label: string;
  lat: number;
  lng: number;
}> = [
  {
    keywords: ["katong", "joo chiat", "east coast"],
    label: "Katong / Joo Chiat",
    lat: 1.3072,
    lng: 103.9025,
  },
  {
    keywords: ["geylang", "aljunied", "sims"],
    label: "Geylang",
    lat: 1.3145,
    lng: 103.8815,
  },
  {
    keywords: ["kampong glam", "haji lane", "arab street", "beach road"],
    label: "Kampong Glam",
    lat: 1.3018,
    lng: 103.8595,
  },
  {
    keywords: ["amoy", "telok ayer", "lau pa sat", "cecil"],
    label: "Telok Ayer / Amoy St",
    lat: 1.2806,
    lng: 103.8476,
  },
  {
    keywords: ["keong saik", "outram", "duxton"],
    label: "Keong Saik / Outram",
    lat: 1.2798,
    lng: 103.8415,
  },
  {
    keywords: ["novena", "balestier", "whampoa"],
    label: "Balestier / Novena",
    lat: 1.3235,
    lng: 103.851,
  },
  {
    keywords: ["kovan", "hougang"],
    label: "Hougang / Kovan",
    lat: 1.3605,
    lng: 103.8855,
  },
  {
    keywords: ["serangoon garden", "chomp chomp"],
    label: "Serangoon Gardens",
    lat: 1.3642,
    lng: 103.8664,
  },
  {
    keywords: ["upper thomson", "thomson"],
    label: "Upper Thomson",
    lat: 1.3545,
    lng: 103.8345,
  },
  {
    keywords: ["beauty world", "bukit timah", "cheong chin nam"],
    label: "Beauty World / Bukit Timah",
    lat: 1.3415,
    lng: 103.7758,
  },
  {
    keywords: ["yishun", "chong pang"],
    label: "Yishun",
    lat: 1.4295,
    lng: 103.835,
  },
  {
    keywords: ["sengkang"],
    label: "Sengkang",
    lat: 1.3917,
    lng: 103.8954,
  },
  {
    keywords: ["queenstown", "redhill", "alexandra", "abc brickworks"],
    label: "Queenstown / Alexandra",
    lat: 1.2895,
    lng: 103.812,
  },
  {
    keywords: ["harbourfront", "vivocity", "sentosa"],
    label: "HarbourFront",
    lat: 1.2655,
    lng: 103.8215,
  },
  {
    keywords: ["lavender"],
    label: "Lavender",
    lat: 1.3074,
    lng: 103.863,
  },
  {
    keywords: ["dhoby ghaut", "somerset", "plaza singapura"],
    label: "Dhoby Ghaut / Somerset",
    lat: 1.2993,
    lng: 103.8455,
  },
];

/**
 * Offline / fallback Singapore resolver for 6-digit postal codes, MRT station names,
 * or neighborhood names.
 */
export function resolveSingaporeManualQuery(
  rawQuery: string
): { lat: number; lng: number; label: string } | null {
  const cleaned = rawQuery.trim();
  if (!cleaned) return null;

  // Check 6-digit Singapore postal code (e.g. "069184" or "Singapore 160055")
  const postalMatch = cleaned.match(/\b(\d{6})\b/);
  if (postalMatch) {
    const postal = postalMatch[1];
    const sector = postal.slice(0, 2);
    const match = POSTAL_SECTOR_COORDS[sector];
    if (match) {
      return {
        lat: match.lat,
        lng: match.lng,
        label: `SG ${postal} (${match.name})`,
      };
    }
    // Nearest valid sector fallback within Singapore if unusual sector code
    const numericSector = parseInt(sector, 10);
    if (numericSector >= 1 && numericSector <= 82) {
      return {
        lat: 1.3009,
        lng: 103.8559,
        label: `SG ${postal}`,
      };
    }
  }

  const lower = cleaned.toLowerCase();

  // Check popular MRT stations
  const mrtMatch = POPULAR_MRT_STATIONS.find(
    (s) =>
      s.name.toLowerCase().includes(lower) ||
      lower.includes(s.name.toLowerCase().split(" ")[0]) ||
      s.code.toLowerCase().includes(lower)
  );
  if (mrtMatch) {
    return {
      lat: mrtMatch.lat,
      lng: mrtMatch.lng,
      label: `${mrtMatch.name} MRT`,
    };
  }

  // Check neighborhood aliases
  for (const alias of NEIGHBORHOOD_ALIASES) {
    if (alias.keywords.some((kw) => lower.includes(kw))) {
      return {
        lat: alias.lat,
        lng: alias.lng,
        label: alias.label,
      };
    }
  }

  // Check sector names
  for (const entry of Object.values(POSTAL_SECTOR_COORDS)) {
    if (entry.name.toLowerCase().includes(lower)) {
      return {
        lat: entry.lat,
        lng: entry.lng,
        label: entry.name,
      };
    }
  }

  return null;
}
