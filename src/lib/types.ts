export type TransportMode = "walk_near" | "walk_1km" | "bus" | "taxi";
export type BudgetTier = "any" | "$" | "$$" | "$$$";
export type PriceSymbol = "$" | "$$" | "$$$" | "$$$$";
export type VenueSetting = "any" | "hawker" | "aircon";

export type CapsuleColor = "emerald" | "cobalt" | "amber" | "crimson";

export interface UserLocation {
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  postal?: string;
  source: "gps" | "mrt" | "postal";
}

export interface GachaFilters {
  transportMode: TransportMode;
  budget: BudgetTier;
  setting: VenueSetting;
  halal: boolean;
  vegetarian: boolean;
  supper: boolean;
  openNowOnly: boolean;
}

/** Compact record shape stored in public/data/sg-eateries.json (16,720 records) */
export interface CompactEateryRecord {
  id: string;
  n: string; // Full store name
  a: string; // Clean full Singapore address
  u: string; // Unit number e.g. #01-04
  v: string; // Parent venue / hawker centre / mall
  p: string; // 6-digit Singapore postal code
  ar: string; // Area / neighborhood
  la: number; // Exact OneMap-snapped latitude
  ln: number; // Exact OneMap-snapped longitude
  px: number; // Estimated price per pax in S$
  t: PriceSymbol; // $, $$, $$$, $$$$
  c: string[]; // Categories
  r: number; // Rating out of 5.0
  h: string; // Operating hours schedule
  f: number; // Bitflags: 1=Halal, 2=Veg, 4=Supper, 8=Hawker/Kopitiam, 16=Cafe/Bakery
  ph?: string; // Phone
  w?: string; // Website
}

export interface StationRecord {
  id: string;
  name: string;
  shortName: string;
  type: "MRT" | "LRT";
  lat: number;
  lng: number;
  postal: string;
  road: string;
}

export interface TravelEstimates {
  straightMeters: number;
  walkMeters: number;
  walkMinutes: number;
  roadMeters: number;
  busStops: number;
  busMinutes: number;
  taxiMinutes: number;
  taxiFareRange: string;
}

export interface RolledEateryReceipt {
  id: string;
  googlePlaceId?: string;
  name: string;
  cleanStoreName: string;
  venue: string;
  unit: string;
  address: string;
  postal: string;
  area: string;
  lat: number;
  lng: number;
  pricePax: number;
  priceSymbol: PriceSymbol;
  categories: string[];
  rating: number;
  userRatingCount?: number;
  hoursSchedule: string;
  todayHours: string;
  openStatusText: string;
  isOpenNow: boolean;
  phone?: string;
  website?: string;
  isHalal: boolean;
  isVegetarian: boolean;
  isSupper: boolean;
  isHawker: boolean;
  capsuleColor: CapsuleColor;
  travel: TravelEstimates;
  /** Official Google Places photo proxy URL if available from server API */
  serverPhotoUrl?: string;
  receiptNo: string;
  issuedAtSgt: string;
}

export interface GachaRollResponse {
  receipt: RolledEateryReceipt;
  totalMatchingInRadius: number;
  source: "google_places_live" | "sg_full_dataset";
  cycleReset?: boolean;
}
