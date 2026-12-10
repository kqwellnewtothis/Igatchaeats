# 🧾 Igatchaeats · Singapore HDB Void Deck Makan Gachapon

**Igatchaeats** is a full-stack, mobile-first interactive Singapore food-discovery web application styled after a **3-dimensional vintage Singapore mama-shop boxy Gachapon machine** standing on a tubular steel rack downstairs in an authentic **Singapore HDB void deck**.

Insert a `S$1` coin, turn the 3D brushed die-cast chrome knob 360°, and crack open a translucent capsule to unroll a **Thermal Makan Receipt** chosen from **16,720+ verified Singapore eateries, hawker stalls, kopitiams, cafes, bakeries, and restaurants** mapped to exact **OneMap Singapore** postal buildings.

---

## ✨ Revamped Core Highlights

1. **16,720+ Verified Singapore Eateries & Exact `S$` Price Tags (`public/data/sg-eateries.json`):**
   - Covers every HDB town, hawker centre, kopitiam, shophouse corridor, and mall across Singapore—each snapped directly to its official **OneMap 6-digit Singapore postal building coordinate**.
   - Includes estimated `~S$/pax` price tags (`$` ≤S$12, `$$` S$13–$28, `$$$` S$29+), operating hours evaluated against live Singapore Time (`Asia/Singapore`), unit numbers (`#01-xx`), parent venues, ratings, phone numbers, and websites.
2. **121,360 Exact 6-Digit Singapore Postal Codes & All 158 Official MRT/LRT Stations:**
   - Sharded OneMap postal building lookup (`public/data/postal/01.json` .. `82.json`) pins any 6-digit Singapore postal code directly to its physical block/building entrance—eliminating sector-level drift.
   - Searchable directory of all **158 official Singapore MRT & LRT stations** plus live high-accuracy browser GPS (with zero-storage privacy consent).
3. **Tangible Transport & Strict Distance Modes:**
   - 🚶 **Walk Near (`≤ 550 m` route):** Right downstairs / sheltered walkway (~5–7 mins walk)
   - 👟 **1 km Walk (`≤ 1.0 km` route):** Strict 1.0 km pedestrian radius (~10–13 mins walk—never silently overflows beyond 1 km!)
   - 🚌 **Bus / MRT (`1 – 3 km`):** 2–7 bus stops or 1–2 MRT stops (~8–15 mins transit)
   - 🚕 **Taxi / Grab (`2 – 8 km`):** Quick cab or drive across neighboring towns (~6–15 mins + metered `S$` fare estimate)
   - Live real-time counter showing the exact number of matching eateries in your selected radius before you spin.
4. **3D Vintage Singapore Mama-Shop Boxy Gachapon & Realistic HDB Downstairs Stage:**
   - Volumetric CSS `preserve-3d` rectangular capsule machine with beveled red ABS top lid, front & right-side clear acrylic windows packed with 3D spherical capsules (each holding a curled thermal slip inside), yellow-and-green molded lower housing, extruded brushed die-cast zinc coin plate, 3D chrome twist bar, and curved black tubular steel stand legs grounded on an authentic Singapore HDB void deck floor.
5. **Unrolling Thermal Makan Receipt & Real Store / Venue Photography (Zero AI Photos):**
   - Cracking open a capsule prints an off-white serrated **Singapore Thermal Makan Receipt** with full store name, parent venue/hawker centre/mall, unit number (`#01-xx`), full street address & 6-digit postal code (with 1-tap copy), itemized `S$` price tag, operating hours, multi-modal Walk / Bus / Taxi directions, embedded zoom-18 Google Maps business pin, and real-world store/venue photography (via Google Places API proxy when configured, or live Wikimedia Commons Singapore photography + direct Google Store & Dish Photos links—never AI-generated images).

---

## 🚀 Quick Start (Local Development)

```bash
git clone https://github.com/kqwellnewtothis/Igatchaeats.git
cd Igatchaeats
npm install
cp .env.example .env.local
npm run dev
```

Igatchaeats works **100% out of the box** using the bundled 16,720-eatery OneMap-verified Singapore dataset, 121,360 OneMap postal building shards, and live Wikimedia/Google Maps embeds.

### Optional Live Google Cloud API Enrichment (`.env.local`)

To enrich rolls with live **Google Places API (New)** storefront photos (proxied server-side via `/api/photo`) and exact **Google Routes API** pedestrian polylines:

1. Enable **Places API (New)**, **Routes API**, **Geocoding API**, and **Maps Embed API** in [Google Cloud Console](https://console.cloud.google.com/).
2. Set `GOOGLE_MAPS_API_KEY` (kept strictly server-side inside `/api/gacha`, `/api/photo`, and `/api/geocode`) in `.env.local`.

---

## 🌐 Live Deployment

- **GitHub Pages:** Automatically built and deployed via `.github/workflows/deploy-pages.yml` on push to `main` at **https://kqwellnewtothis.github.io/Igatchaeats/**.
- **Full-Stack Node / Vercel:** Deploy directly with `npm run build && npm start` (or Vercel) with optional `GOOGLE_MAPS_API_KEY` environment variable.
