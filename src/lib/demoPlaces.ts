import {
  computeCapsuleRarity,
  estimateWalkingFromCoords,
  getRadiusMeters,
} from "./singapore";
import type {
  GachaApiResponse,
  GachaFilters,
  PriceSymbol,
  RolledPlace,
} from "./types";

export function withBasePath(assetPath: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  if (!assetPath.startsWith("/")) return `${base}/${assetPath}`;
  return `${base}${assetPath}`;
}

interface DemoSpotSeed {
  id: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  userRatingCount: number;
  priceSymbol: PriceSymbol;
  halal: boolean;
  vegetarian: boolean;
  supper: boolean;
  is24Hours?: boolean;
  openHourSg: number; // 0-23
  closeHourSg: number; // 1-27 (e.g. 26 = 2:00 AM next day)
  closingLabel: string;
  imageKey:
    | "hawker"
    | "cafe"
    | "treat"
    | "supper"
    | "laksa"
    | "veggie";
  summary: string;
  tags: string[];
}

const FOOD_ILLUSTRATIONS: Record<DemoSpotSeed["imageKey"], string> = {
  hawker: "/images/food/hawker-feast.jpg",
  cafe: "/images/food/cafe-brunch.jpg",
  treat: "/images/food/treat-feast.jpg",
  supper: "/images/food/supper-prata.jpg",
  laksa: "/images/food/laksa-satay.jpg",
  veggie: "/images/food/veggie-leicha.jpg",
};

export function getFallbackIllustration(options: {
  priceSymbol: PriceSymbol;
  vegetarian?: boolean;
  halal?: boolean;
  supper?: boolean;
}): string {
  if (options.vegetarian) return withBasePath(FOOD_ILLUSTRATIONS.veggie);
  if (options.supper) return withBasePath(FOOD_ILLUSTRATIONS.supper);
  if (options.halal) return withBasePath(FOOD_ILLUSTRATIONS.laksa);
  if (options.priceSymbol === "$$$") return withBasePath(FOOD_ILLUSTRATIONS.treat);
  if (options.priceSymbol === "$$") return withBasePath(FOOD_ILLUSTRATIONS.cafe);
  return withBasePath(FOOD_ILLUSTRATIONS.hawker);
}

const DEMO_SINGAPORE_SPOTS: DemoSpotSeed[] = [
  // CENTRAL — MAXWELL / CHINATOWN / TANJONG PAGAR / RAFFLES PLACE
  {
    id: "demo-maxwell-tiantian",
    name: "Tian Tian Hainanese Chicken Rice",
    category: "Hawker Legend · Maxwell Food Centre",
    address: "1 Kadayanallur St, #01-10/11 Maxwell Food Centre, Singapore 069184",
    lat: 1.2803,
    lng: 103.8448,
    rating: 4.5,
    userRatingCount: 3840,
    priceSymbol: "$",
    halal: false,
    vegetarian: false,
    supper: false,
    openHourSg: 10,
    closeHourSg: 20,
    closingLabel: "Closes at 8:00 PM",
    imageKey: "hawker",
    summary:
      "Silky poached chicken over fragrant pandan rice with punchy house-ground garlic chilli at Maxwell.",
    tags: ["Hawker Gem", "Michelin Bib"],
  },
  {
    id: "demo-chinatown-tongheng",
    name: "Tong Heng Traditional Cantonese Pastries",
    category: "Heritage Bakery & Kopi",
    address: "285 South Bridge Rd, Singapore 058833",
    lat: 1.2814,
    lng: 103.8442,
    rating: 4.6,
    userRatingCount: 1460,
    priceSymbol: "$",
    halal: false,
    vegetarian: true,
    supper: false,
    openHourSg: 9,
    closeHourSg: 19,
    closingLabel: "Closes at 7:00 PM",
    imageKey: "cafe",
    summary:
      "Beloved Chinatown institution famous for diamond-shaped flaky egg tarts and freshly brewed kopi.",
    tags: ["Heritage", "Vegetarian-friendly"],
  },
  {
    id: "demo-laupasat-satay",
    name: "Lau Pa Sat Satay Street (Stalls 7 & 8)",
    category: "Open-Air Satay & Hawker Feast",
    address: "18 Raffles Quay, Boon Tat St, Singapore 048582",
    lat: 1.2805,
    lng: 103.8504,
    rating: 4.5,
    userRatingCount: 5420,
    priceSymbol: "$",
    halal: true,
    vegetarian: false,
    supper: true,
    is24Hours: true,
    openHourSg: 0,
    closeHourSg: 24,
    closingLabel: "Open 24 Hours (Satay till 2:00 AM)",
    imageKey: "laksa",
    summary:
      "Charcoal-grilled chicken, beef, and prawn satay under the iconic Victorian cast-iron pavilion.",
    tags: ["Halal Options", "Late-Night Supper"],
  },
  {
    id: "demo-tanjongpagar-wholeearth",
    name: "Whole Earth",
    category: "Peranakan-Thai Plant-Based Dining",
    address: "76 Peck Seah St, Singapore 079331",
    lat: 1.2768,
    lng: 103.8444,
    rating: 4.6,
    userRatingCount: 1620,
    priceSymbol: "$$$",
    halal: false,
    vegetarian: true,
    supper: false,
    openHourSg: 11,
    closeHourSg: 22,
    closingLabel: "Closes at 10:00 PM",
    imageKey: "veggie",
    summary:
      "Michelin Bib Gourmand Peranakan-Thai vegetarian restaurant celebrated for Penang Rendang and Olive Rice.",
    tags: ["Vegetarian", "Michelin Bib"],
  },
  {
    id: "demo-amoystreet-birds",
    name: "Birds of a Feather",
    category: "Contemporary Sichuan Shophouse Dining",
    address: "115 Amoy St, #01-01, Singapore 069935",
    lat: 1.2812,
    lng: 103.8476,
    rating: 4.6,
    userRatingCount: 1710,
    priceSymbol: "$$$",
    halal: false,
    vegetarian: false,
    supper: false,
    openHourSg: 11,
    closeHourSg: 23,
    closingLabel: "Closes at 11:00 PM",
    imageKey: "treat",
    summary:
      "Sunlit heritage shophouse serving modern Sichuan plates, specialty coffee, and craft mocktails.",
    tags: ["Shophouse Gem", "Treat Yourself"],
  },
  {
    id: "demo-raffles-arcadefishsoup",
    name: "Han Kee Fish Soup · Amoy Street",
    category: "Hawker Centre · Teochew Sliced Fish Soup",
    address: "7 Maxwell Rd, #02-129 Amoy Street Food Centre, Singapore 069111",
    lat: 1.2793,
    lng: 103.8467,
    rating: 4.5,
    userRatingCount: 980,
    priceSymbol: "$",
    halal: false,
    vegetarian: false,
    supper: false,
    openHourSg: 10,
    closeHourSg: 16,
    closingLabel: "Closes at 4:00 PM",
    imageKey: "hawker",
    summary:
      "Crystal-clear umami broth generously loaded with fresh thick-cut Mackeral slices.",
    tags: ["CBD Favourite", "Hawker Gem"],
  },

  // TIONG BAHRU
  {
    id: "demo-tiongbahru-bakery",
    name: "Tiong Bahru Bakery (Eng Hoon Flagship)",
    category: "Artisanal Bakery & Cafe",
    address: "56 Eng Hoon St, #01-70, Singapore 160056",
    lat: 1.2843,
    lng: 103.8336,
    rating: 4.5,
    userRatingCount: 2950,
    priceSymbol: "$$",
    halal: false,
    vegetarian: true,
    supper: false,
    openHourSg: 7,
    closeHourSg: 20,
    closingLabel: "Closes at 8:00 PM",
    imageKey: "cafe",
    summary:
      "Cozy Art Deco estate cafe famed for caramelized kouign amann, flaky croissants, and flat whites.",
    tags: ["Cafe Hopping", "Vegetarian-friendly"],
  },
  {
    id: "demo-tiongbahru-market",
    name: "Jian Bo Shui Kueh @ Tiong Bahru Market",
    category: "Hawker Centre · Steamed Rice Cakes",
    address: "30 Seng Poh Rd, #02-05 Tiong Bahru Market, Singapore 168898",
    lat: 1.285,
    lng: 103.8324,
    rating: 4.5,
    userRatingCount: 1180,
    priceSymbol: "$",
    halal: false,
    vegetarian: false,
    supper: false,
    openHourSg: 6,
    closeHourSg: 21,
    closingLabel: "Closes at 9:00 PM",
    imageKey: "hawker",
    summary:
      "Pillowy steamed rice cakes crowned with savoury chai poh (preserved radish) and sesame oil sambal.",
    tags: ["Breakfast & Tea", "Hawker Classic"],
  },

  // BUGIS / KAMPONG GLAM / JALAN BESAR / LITTLE INDIA
  {
    id: "demo-bugis-zamzam",
    name: "Singapore Zam Zam Restaurant",
    category: "Heritage Muslim-Indian Murtabak & Briyani",
    address: "697-699 North Bridge Rd, Singapore 198675",
    lat: 1.3021,
    lng: 103.8586,
    rating: 4.4,
    userRatingCount: 7450,
    priceSymbol: "$",
    halal: true,
    vegetarian: false,
    supper: true,
    openHourSg: 7,
    closeHourSg: 23,
    closingLabel: "Closes at 11:00 PM",
    imageKey: "supper",
    summary:
      "Serving crispy stuffed murtabak, fragrant dum briyani, and frothy teh tarik opposite Sultan Mosque since 1908.",
    tags: ["Halal", "Supper Favourite"],
  },
  {
    id: "demo-bugis-hajahmaimunah",
    name: "Hajah Maimunah Restaurant",
    category: "Traditional Kampung Nasi Padang",
    address: "11 & 15 Jalan Pisang, Singapore 199078",
    lat: 1.3033,
    lng: 103.8577,
    rating: 4.5,
    userRatingCount: 3180,
    priceSymbol: "$",
    halal: true,
    vegetarian: false,
    supper: false,
    openHourSg: 7,
    closeHourSg: 20,
    closingLabel: "Closes at 8:00 PM",
    imageKey: "laksa",
    summary:
      "Michelin Bib Gourmand Malay eatery beloved for tahu telur, beef rendang, and grilled sundanese chicken.",
    tags: ["Halal", "Michelin Bib"],
  },
  {
    id: "demo-jalanbesar-sweechoon",
    name: "Swee Choon Tim Sum Restaurant",
    category: "Late-Night Dim Sum Supper Institution",
    address: "183/185/187/189/191/193 Jalan Besar, Singapore 208882",
    lat: 1.3081,
    lng: 103.8569,
    rating: 4.3,
    userRatingCount: 6290,
    priceSymbol: "$$",
    halal: false,
    vegetarian: false,
    supper: true,
    openHourSg: 9,
    closeHourSg: 26,
    closingLabel: "Closes at 2:00 AM",
    imageKey: "cafe",
    summary:
      "Iconic shophouse dim sum supper spot serving salted egg yolk custard buns, siew mai, and Sichuan chilli wontons.",
    tags: ["Supper Icon", "Dim Sum"],
  },
  {
    id: "demo-littleindia-mtr",
    name: "MTR Singapore",
    category: "Authentic Bengaluru Vegetarian Dining",
    address: "438 Serangoon Rd, Singapore 218133",
    lat: 1.3125,
    lng: 103.8562,
    rating: 4.6,
    userRatingCount: 4180,
    priceSymbol: "$$",
    halal: true,
    vegetarian: true,
    supper: false,
    openHourSg: 8,
    closeHourSg: 22,
    closingLabel: "Closes at 10:00 PM",
    imageKey: "veggie",
    summary:
      "Golden crispy ghee masala dosa, steamed rava idli, and aromatic South Indian filter coffee.",
    tags: ["100% Vegetarian", "Halal-friendly"],
  },
  {
    id: "demo-littleindia-komalavilas",
    name: "Komala Vilas (Serangoon Road)",
    category: "Heritage South Indian Vegetarian",
    address: "76-78 Serangoon Rd, Singapore 217981",
    lat: 1.3065,
    lng: 103.8511,
    rating: 4.4,
    userRatingCount: 3920,
    priceSymbol: "$",
    halal: true,
    vegetarian: true,
    supper: true,
    openHourSg: 7,
    closeHourSg: 23,
    closingLabel: "Closes at 10:30 PM",
    imageKey: "veggie",
    summary:
      "Banana-leaf vegetarian rice thali sets, paper dosai, and sweet masala chai since 1947.",
    tags: ["100% Vegetarian", "Heritage"],
  },
  {
    id: "demo-beachroad-coconutclub",
    name: "The Coconut Club (Beach Road)",
    category: "Elevated Malaysian-Singaporean Nasi Lemak",
    address: "269 Beach Rd, Singapore 199546",
    lat: 1.3008,
    lng: 103.8608,
    rating: 4.5,
    userRatingCount: 1940,
    priceSymbol: "$$$",
    halal: false,
    vegetarian: false,
    supper: false,
    openHourSg: 11,
    closeHourSg: 22,
    closingLabel: "Closes at 10:00 PM",
    imageKey: "treat",
    summary:
      "Cold-pressed coconut milk nasi lemak with spiced ayam goreng berempah and chendol.",
    tags: ["Shophouse Feast", "Michelin Selected"],
  },

  // ORCHARD / SOMERSET / DHOBY GHAUT
  {
    id: "demo-orchard-killiney",
    name: "Killiney Kopitiam (67 Killiney Flagship)",
    category: "Traditional Hainanese Kopitiam",
    address: "67 Killiney Rd, Singapore 239525",
    lat: 1.2989,
    lng: 103.8396,
    rating: 4.3,
    userRatingCount: 1680,
    priceSymbol: "$",
    halal: false,
    vegetarian: true,
    supper: false,
    openHourSg: 6,
    closeHourSg: 20,
    closingLabel: "Closes at 8:00 PM",
    imageKey: "cafe",
    summary:
      "Singapore's oldest Hainanese kopitiam grilling charcoal kaya butter toast alongside soft-boiled eggs & kopi.",
    tags: ["Kaya Toast", "Kopitiam"],
  },
  {
    id: "demo-orchard-pscafe",
    name: "PS.Cafe at Palais Renaissance",
    category: "Lush Conservatory Brunch & Dining",
    address: "390 Orchard Rd, #02-09A Palais Renaissance, Singapore 238871",
    lat: 1.3068,
    lng: 103.8297,
    rating: 4.5,
    userRatingCount: 2260,
    priceSymbol: "$$$",
    halal: false,
    vegetarian: true,
    supper: true,
    openHourSg: 10,
    closeHourSg: 23,
    closingLabel: "Closes at 11:00 PM",
    imageKey: "treat",
    summary:
      "Truffle shoestring fries, crab tart, and towering double chocolate blackout cake in a sunlit atrium.",
    tags: ["Treat Yourself", "Vegetarian Options"],
  },
  {
    id: "demo-orchard-alfalah",
    name: "Al-Falah Restaurant (Orchard / Cairnhill)",
    category: "24-Hour Halal Prata & Mamak Supper",
    address: "681 Race Course / Cairnhill Corridor, Singapore 229524",
    lat: 1.3036,
    lng: 103.8364,
    rating: 4.3,
    userRatingCount: 920,
    priceSymbol: "$",
    halal: true,
    vegetarian: true,
    supper: true,
    is24Hours: true,
    openHourSg: 0,
    closeHourSg: 24,
    closingLabel: "Open 24 Hours",
    imageKey: "supper",
    summary:
      "Crispy tissue prata, cheese egg prata, and maggi goreng around the clock near Orchard.",
    tags: ["Halal", "Open 24 Hours", "Supper"],
  },

  // EAST — KATONG / MARINE PARADE / PAYA LEBAR / BEDOK / TAMPINES / CHANGI
  {
    id: "demo-katong-328laksa",
    name: "328 Katong Laksa",
    category: "Iconic Peranakan Coconut Laksa",
    address: "51 East Coast Rd, Singapore 428770",
    lat: 1.3051,
    lng: 103.9052,
    rating: 4.4,
    userRatingCount: 3680,
    priceSymbol: "$",
    halal: false,
    vegetarian: false,
    supper: false,
    openHourSg: 9,
    closeHourSg: 22,
    closingLabel: "Closes at 9:30 PM",
    imageKey: "laksa",
    summary:
      "Rich spicy-lemak coconut prawn broth with cut thick rice noodles eaten purely with a soup spoon, plus otah.",
    tags: ["Katong Icon", "Hawker Classic"],
  },
  {
    id: "demo-katong-birdsofparadise",
    name: "Birds of Paradise Gelato & Cafe (Katong)",
    category: "Botanical Gelato & Waffle Cafe",
    address: "63 East Coast Rd, #01-05, Singapore 428776",
    lat: 1.3054,
    lng: 103.9055,
    rating: 4.6,
    userRatingCount: 2150,
    priceSymbol: "$$",
    halal: false,
    vegetarian: true,
    supper: true,
    openHourSg: 12,
    closeHourSg: 23,
    closingLabel: "Closes at 10:30 PM",
    imageKey: "cafe",
    summary:
      "Southeast Asian botanical flavours like White Chrysanthemum and Pandan inside house-baked thyme cones.",
    tags: ["Vegetarian-friendly", "Dessert Gem"],
  },
  {
    id: "demo-payalebar-sinarpagi",
    name: "Sinar Pagi Nasi Padang (Geylang Serai)",
    category: "Hawker Centre · Minangkabau Nasi Padang",
    address: "1 Geylang Serai, #02-137 Geylang Serai Market, Singapore 402001",
    lat: 1.3168,
    lng: 103.8981,
    rating: 4.5,
    userRatingCount: 1020,
    priceSymbol: "$",
    halal: true,
    vegetarian: false,
    supper: false,
    openHourSg: 8,
    closeHourSg: 20,
    closingLabel: "Closes at 8:00 PM",
    imageKey: "laksa",
    summary:
      "Authentic Bukit Tinggi style Ayam Panggang, Assad Fish, and rich smoky Beef Rendang.",
    tags: ["Halal", "Geylang Serai"],
  },
  {
    id: "demo-bedok-85fengshan",
    name: "Fengshan Market & Food Centre (Bedok 85)",
    category: "Heartland Supper Hawker Centre",
    address: "85 Bedok North Street 4, Singapore 460085",
    lat: 1.3319,
    lng: 103.9388,
    rating: 4.5,
    userRatingCount: 4890,
    priceSymbol: "$",
    halal: true,
    vegetarian: false,
    supper: true,
    openHourSg: 7,
    closeHourSg: 26,
    closingLabel: "Closes at 1:30 AM",
    imageKey: "laksa",
    summary:
      "East-side supper paradise famous for soup bak chor mee, BBQ sambal stingray, and satay bee hoon.",
    tags: ["East-Side Legend", "Late-Night Supper"],
  },
  {
    id: "demo-tampines-roundmarket",
    name: "Tampines Round Market & Food Centre",
    category: "Beloved Heartland Morning & Lunch Hawker",
    address: "137 Tampines St. 11, Singapore 521137",
    lat: 1.3459,
    lng: 103.9447,
    rating: 4.5,
    userRatingCount: 3320,
    priceSymbol: "$",
    halal: true,
    vegetarian: true,
    supper: false,
    openHourSg: 6,
    closeHourSg: 21,
    closingLabel: "Closes at 9:00 PM",
    imageKey: "hawker",
    summary:
      "Circular neighbourhood market housing legendary Sarawak Kolo Mee, Chai Tow Kway, and Halal Nasi Ambeng.",
    tags: ["Heartland Icon", "Halal & Veg Stalls"],
  },
  {
    id: "demo-tampines-springleaf",
    name: "Springleaf Prata Place (Tampines / East)",
    category: "Halal Artisanal Roti Prata & Teh Tarik",
    address: "801 Tampines Ave 4, #01-259, Singapore 520801",
    lat: 1.3484,
    lng: 103.9386,
    rating: 4.4,
    userRatingCount: 1520,
    priceSymbol: "$",
    halal: true,
    vegetarian: true,
    supper: true,
    openHourSg: 8,
    closeHourSg: 24,
    closingLabel: "Closes at 12:00 AM",
    imageKey: "supper",
    summary:
      "Crispy plain & Plastercita egg Benedict prata served alongside rich fish curry and frothy teh tarik.",
    tags: ["Halal Certified", "Supper", "Veg Options"],
  },
  {
    id: "demo-changi-jumboseafood",
    name: "JUMBO Seafood (Jewel Changi Airport)",
    category: "Iconic Singapore Chilli Crab Feast",
    address: "78 Airport Blvd., #03-202/203/204 Jewel Changi, Singapore 819666",
    lat: 1.3601,
    lng: 103.9896,
    rating: 4.6,
    userRatingCount: 3490,
    priceSymbol: "$$$",
    halal: false,
    vegetarian: false,
    supper: false,
    openHourSg: 11,
    closeHourSg: 23,
    closingLabel: "Closes at 11:00 PM",
    imageKey: "treat",
    summary:
      "Award-winning Singapore Chilli Crab with golden fried mantou overlooking the Rain Vortex.",
    tags: ["Chilli Crab", "Treat Yourself"],
  },

  // NORTH & NORTH-EAST — TOA PAYOH / BISHAN / AMK / SERANGOON / PUNGGOL / WOODLANDS
  {
    id: "demo-toapayoh-creamier",
    name: "Creamier Handcrafted Ice Cream & Coffee",
    category: "HDB Void Deck Artisanal Waffle & Coffee Cafe",
    address: "131 Toa Payoh Lor 1, #01-02, Singapore 310131",
    lat: 1.3375,
    lng: 103.8447,
    rating: 4.6,
    userRatingCount: 2480,
    priceSymbol: "$$",
    halal: false,
    vegetarian: true,
    supper: true,
    openHourSg: 12,
    closeHourSg: 23,
    closingLabel: "Closes at 10:30 PM",
    imageKey: "cafe",
    summary:
      "True HDB void deck gem serving crisp golden Belgian waffles topped with Sea Salt Gula Melaka & Roasted Pistachio.",
    tags: ["HDB Void Deck Cafe", "Vegetarian-friendly"],
  },
  {
    id: "demo-toapayoh-lor8hawker",
    name: "Toa Payoh Lorong 8 Market & Food Centre",
    category: "Heartland Hawker Feast",
    address: "210 Lor 8 Toa Payoh, Singapore 310210",
    lat: 1.3403,
    lng: 103.8544,
    rating: 4.4,
    userRatingCount: 2740,
    priceSymbol: "$",
    halal: true,
    vegetarian: true,
    supper: true,
    openHourSg: 6,
    closeHourSg: 23,
    closingLabel: "Closes at 11:00 PM",
    imageKey: "hawker",
    summary:
      "Beloved Toa Payoh hawker hub famous for crispy oyster omelette, prawn Hokkien mee, and thunder tea rice.",
    tags: ["Heartland Gem", "Supper"],
  },
  {
    id: "demo-bishan-mingfa",
    name: "Ming Fa Fishball Noodles (Upper Thomson)",
    category: "24-Hour Teochew Minced Meat Noodle Supper",
    address: "246B Upper Thomson Rd, Singapore 574370",
    lat: 1.3536,
    lng: 103.8347,
    rating: 4.3,
    userRatingCount: 2190,
    priceSymbol: "$",
    halal: false,
    vegetarian: false,
    supper: true,
    is24Hours: true,
    openHourSg: 0,
    closeHourSg: 24,
    closingLabel: "Open 24 Hours",
    imageKey: "hawker",
    summary:
      "Springy mee pok tossed in vinegar-chilli sauce with handmade bouncy fishballs at any hour of the night.",
    tags: ["Open 24 Hours", "Supper Classic"],
  },
  {
    id: "demo-amk-centralhawker",
    name: "Ang Mo Kio 628 Market & Food Centre",
    category: "Heartland Hawker Centre",
    address: "628 Ang Mo Kio Ave 4, Singapore 560628",
    lat: 1.3808,
    lng: 103.8408,
    rating: 4.5,
    userRatingCount: 2610,
    priceSymbol: "$",
    halal: true,
    vegetarian: true,
    supper: false,
    openHourSg: 6,
    closeHourSg: 21,
    closingLabel: "Closes at 9:00 PM",
    imageKey: "hawker",
    summary:
      "Famous for Ho Bee Pie Tee, fragrant Hainanese chicken rice, and smoky char kway teow.",
    tags: ["Heartland Favourite", "Hawker Gem"],
  },
  {
    id: "demo-serangoon-chompchomp",
    name: "Chomp Chomp Food Centre",
    category: "Iconic Evening & Supper Hawker Hub",
    address: "20 Kensington Park Rd, Serangoon Gardens, Singapore 557269",
    lat: 1.3643,
    lng: 103.8665,
    rating: 4.4,
    userRatingCount: 5180,
    priceSymbol: "$",
    halal: false,
    vegetarian: false,
    supper: true,
    openHourSg: 16,
    closeHourSg: 24,
    closingLabel: "Closes at 12:00 AM",
    imageKey: "laksa",
    summary:
      "Wok-hei Hokkien prawn mee, honey-glazed BBQ chicken wings, satay, and giant towers of sugarcane juice.",
    tags: ["Supper Hotspot", "Wok Hei"],
  },
  {
    id: "demo-serangoon-greendot",
    name: "Greendot Vegetarian Bistro (NEX Serangoon)",
    category: "Modern Asian Meat-Free Comfort Food",
    address: "23 Serangoon Central, #02-K2/K3/K4 NEX, Singapore 556083",
    lat: 1.3507,
    lng: 103.8722,
    rating: 4.5,
    userRatingCount: 940,
    priceSymbol: "$$",
    halal: true,
    vegetarian: true,
    supper: false,
    openHourSg: 11,
    closeHourSg: 22,
    closingLabel: "Closes at 9:30 PM",
    imageKey: "veggie",
    summary:
      "Signature vegetarian coconut laksa, lion's mane mushroom rendang bento, and herbal Angelica soup.",
    tags: ["100% Vegetarian", "Halal-friendly"],
  },
  {
    id: "demo-punggol-whiskpaddle",
    name: "Whisk & Paddle (Punggol Waterway)",
    category: "Riverside Verandah Cafe & All-Day Brunch",
    address: "10 Tebing Ln, #01-01, Singapore 828836",
    lat: 1.3929,
    lng: 103.9168,
    rating: 4.3,
    userRatingCount: 2090,
    priceSymbol: "$$",
    halal: false,
    vegetarian: true,
    supper: true,
    openHourSg: 9,
    closeHourSg: 23,
    closingLabel: "Closes at 11:00 PM",
    imageKey: "cafe",
    summary:
      "Breezy riverside boardwalk cafe serving eggs Benedict, artisanal pizzas, and iced pandan lattes.",
    tags: ["Riverside Cafe", "Vegetarian Options"],
  },
  {
    id: "demo-woodlands-rasaistimewa",
    name: "Rasa Istimewa Waterfront Restaurant",
    category: "Halal Straits-View Seafood & Satay",
    address: "6A Admiralty Rd West, Woodlands Waterfront Park, Singapore 757445",
    lat: 1.4533,
    lng: 103.7788,
    rating: 4.4,
    userRatingCount: 3290,
    priceSymbol: "$$$",
    halal: true,
    vegetarian: false,
    supper: true,
    openHourSg: 12,
    closeHourSg: 24,
    closingLabel: "Closes at 12:00 AM",
    imageKey: "treat",
    summary:
      "Breezy jetty dining over the Johor Strait serving Halal BBQ seafood, salted egg crab, and satay.",
    tags: ["Halal Certified", "Waterfront Feast", "Supper"],
  },

  // WEST — HOLLAND VILLAGE / BUONA VISTA / CLEMENTI / JURONG EAST
  {
    id: "demo-hollandv-lolas",
    name: "Lola's Cafe (Holland Village)",
    category: "Warm Timber & Terracotta Neighbourhood Cafe",
    address: "48 Lor Mambong, Holland Village, Singapore 277699",
    lat: 1.3114,
    lng: 103.7949,
    rating: 4.6,
    userRatingCount: 1980,
    priceSymbol: "$$",
    halal: false,
    vegetarian: true,
    supper: false,
    openHourSg: 9,
    closeHourSg: 22,
    closingLabel: "Closes at 10:00 PM",
    imageKey: "cafe",
    summary:
      "Crispy honey paprika wings, miso salmon grain bowls, and specialty espresso in Holland Village.",
    tags: ["Cafe Gem", "Vegetarian Options"],
  },
  {
    id: "demo-hollandv-hawker",
    name: "Holland Village Market & Food Centre",
    category: "Open-Air Neighbourhood Hawker Centre",
    address: "1 Lor Mambong, Singapore 277700",
    lat: 1.311,
    lng: 103.7955,
    rating: 4.3,
    userRatingCount: 1790,
    priceSymbol: "$",
    halal: true,
    vegetarian: true,
    supper: false,
    openHourSg: 6,
    closeHourSg: 21,
    closingLabel: "Closes at 9:00 PM",
    imageKey: "hawker",
    summary:
      "Classic West-side breakfast & lunch spot for nasi lemak, handmade fishball noodles, and kopi-o.",
    tags: ["Hawker Hub", "Halal & Veg Stalls"],
  },
  {
    id: "demo-clementi-fongseng",
    name: "Fong Seng Fast Food Nasi Lemak",
    category: "Late-Night West-Side Nasi Lemak Supper",
    address: "22 Clementi Rd, Singapore 129751",
    lat: 1.2981,
    lng: 103.7706,
    rating: 4.3,
    userRatingCount: 1490,
    priceSymbol: "$",
    halal: true,
    vegetarian: false,
    supper: true,
    openHourSg: 6,
    closeHourSg: 26,
    closingLabel: "Closes at 2:00 AM",
    imageKey: "laksa",
    summary:
      "Campus & West-side supper staple serving pandan coconut rice, crispy chicken wings, and sweet-spicy sambal.",
    tags: ["Halal Ingredients", "Late-Night Supper"],
  },
  {
    id: "demo-west-alazhar",
    name: "Al-Azhar Eating Restaurant (Bukit Timah / West)",
    category: "24-Hour Halal Supper Wonderland",
    address: "11 Cheong Chin Nam Rd, Singapore 599736",
    lat: 1.3428,
    lng: 103.7757,
    rating: 4.3,
    userRatingCount: 4680,
    priceSymbol: "$",
    halal: true,
    vegetarian: true,
    supper: true,
    is24Hours: true,
    openHourSg: 0,
    closeHourSg: 24,
    closingLabel: "Open 24 Hours",
    imageKey: "supper",
    summary:
      "Round-the-clock Halal prata, butter chicken naan, tom yum seafood, and Milo dinosaur.",
    tags: ["Halal Certified", "Open 24 Hours", "Veg Options"],
  },
  {
    id: "demo-jurongeast-dianxiaoer",
    name: "Dian Xiao Er (Jem Jurong East)",
    category: "Herbal Roast Duck & Chinese Comfort Dining",
    address: "50 Jurong Gateway Rd, #03-08 Jem, Singapore 608549",
    lat: 1.3333,
    lng: 103.7434,
    rating: 4.5,
    userRatingCount: 1640,
    priceSymbol: "$$",
    halal: false,
    vegetarian: true,
    supper: false,
    openHourSg: 11,
    closeHourSg: 22,
    closingLabel: "Closes at 9:30 PM",
    imageKey: "treat",
    summary:
      "Crispy golden Angelica-herb roasted duck, wheatgrass tofu, and double-boiled soups.",
    tags: ["West-Side Favourite", "Family Dining"],
  },
];

function getCurrentSingaporeHour(): number {
  try {
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Singapore",
      hour: "numeric",
      hour12: false,
    }).format(new Date());
    const parsed = parseInt(formatted, 10);
    return Number.isNaN(parsed) ? 12 : parsed % 24;
  } catch {
    return 12;
  }
}

function isSpotOpenInSingapore(spot: DemoSpotSeed, sgHour: number): boolean {
  if (spot.is24Hours) return true;
  if (spot.closeHourSg <= 24) {
    return sgHour >= spot.openHourSg && sgHour < spot.closeHourSg;
  }
  // Cross-midnight spot (e.g. open 16 -> 26 means 4 PM to 2 AM)
  const wrappedClose = spot.closeHourSg - 24;
  return sgHour >= spot.openHourSg || sgHour < wrappedClose;
}

export function rollDemoSingaporePlace(params: {
  lat: number;
  lng: number;
  filters: GachaFilters;
  excludeIds: string[];
}): GachaApiResponse {
  const { lat, lng, filters, excludeIds } = params;
  const sgHour = getCurrentSingaporeHour();
  const radiusMeters = getRadiusMeters(filters.distanceMode);

  // Attach distance to every demo spot
  const annotated = DEMO_SINGAPORE_SPOTS.map((spot) => {
    const walk = estimateWalkingFromCoords(lat, lng, spot.lat, spot.lng);
    const openNow = isSpotOpenInSingapore(spot, sgHour);
    return { spot, ...walk, openNow };
  });

  // 1. Filter by currently open (if none open at e.g. 4am for strict dietary combo, keep 24h or all matching)
  const matchingDietaryAndBudget = annotated.filter(({ spot }) => {
    if (filters.budget !== "any" && spot.priceSymbol !== filters.budget) {
      return false;
    }
    if (filters.halal && !spot.halal) return false;
    if (filters.vegetarian && !spot.vegetarian) return false;
    if (filters.supper && !spot.supper) return false;
    return true;
  });

  const basePool =
    matchingDietaryAndBudget.length > 0
      ? matchingDietaryAndBudget
      : annotated.filter(({ spot }) => {
          if (filters.halal && !spot.halal) return false;
          if (filters.vegetarian && !spot.vegetarian) return false;
          return true;
        });

  const openPool = basePool.filter((item) => item.openNow);
  const activePool = openPool.length > 0 ? openPool : basePool;

  // Prefer spots within walking radius; if user picked an outer neighborhood without a sample inside radius, pick from 4 nearest matching sample spots
  const withinRadius = activePool.filter(
    (item) => item.distanceMeters <= radiusMeters
  );
  let relaxedRadius = false;
  let candidatePool = withinRadius;

  if (candidatePool.length === 0) {
    relaxedRadius = true;
    candidatePool = [...activePool]
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, 5);
  }

  // Apply No-Repeat session memory
  const excludeSet = new Set(excludeIds);
  let unseen = candidatePool.filter((item) => !excludeSet.has(item.spot.id));
  let cycleReset = false;
  if (unseen.length === 0) {
    unseen = candidatePool;
    cycleReset = excludeIds.length > 0;
  }

  const chosen = unseen[Math.floor(Math.random() * unseen.length)];
  const { spot, distanceMeters, walkMinutes } = chosen;
  const rarity = computeCapsuleRarity(
    spot.priceSymbol,
    spot.rating,
    spot.userRatingCount
  );
  const photoPath = withBasePath(FOOD_ILLUSTRATIONS[spot.imageKey]);

  const place: RolledPlace = {
    id: spot.id,
    name: spot.name,
    category: spot.category,
    address: spot.address,
    lat: spot.lat,
    lng: spot.lng,
    rating: spot.rating,
    userRatingCount: spot.userRatingCount,
    priceSymbol: spot.priceSymbol,
    rarity,
    openNow: true,
    closingText: spot.closingLabel,
    walkMinutes,
    distanceMeters,
    walkSource: "haversine",
    photoUrl: photoPath,
    fallbackPhotoUrl: photoPath,
    summary: spot.summary,
    tags: spot.tags,
  };

  return {
    place,
    demoMode: true,
    cycleReset,
    relaxedRadius,
  };
}
