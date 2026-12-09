export type DistanceMode = "lazy" | "willing";
export type BudgetTier = "any" | "$" | "$$" | "$$$";
export type PriceSymbol = "$" | "$$" | "$$$";

export type CapsuleRarity = "mint" | "blue" | "gold" | "rainbow";

export interface UserLocation {
  lat: number;
  lng: number;
  label: string;
  source: "gps" | "mrt" | "postal";
}

export interface GachaFilters {
  distanceMode: DistanceMode; // "lazy" (~800m) | "willing" (~1800m)
  budget: BudgetTier;
  halal: boolean;
  vegetarian: boolean;
  supper: boolean;
}

export interface RolledPlace {
  id: string;
  googlePlaceId?: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  userRatingCount: number;
  priceSymbol: PriceSymbol;
  rarity: CapsuleRarity;
  openNow: boolean;
  closingText: string;
  walkMinutes: number;
  distanceMeters: number;
  walkSource: "routes_api" | "haversine";
  photoUrl: string;
  fallbackPhotoUrl: string;
  summary?: string;
  tags: string[];
  googleMapsUri?: string;
}

export interface GachaApiResponse {
  place: RolledPlace;
  demoMode: boolean;
  cycleReset?: boolean;
  relaxedRadius?: boolean;
}

export interface MrtStation {
  id: string;
  name: string;
  code: string;
  lineColor: string;
  region: "Central" | "East" | "North-East" | "North" | "West";
  lat: number;
  lng: number;
}
