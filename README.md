# 🎰 Igatchaeats (`BLK 888 · Makan Gachapon`)

> *"Eh, eat what ah?"* — Curing Singapore makan indecision, one pastel gachapon capsule at a time!

**Igatchaeats** is a mobile-first, interactive Singapore food-discovery web application disguised as a cozy **pastel Gachapon machine** tucked under the **ground-level void deck of a Singapore HDB block (`BLK 888`)**.

Drop a coin into the slot, twist the crank 360°, and crack open a rarity-colored capsule to reveal a **currently open, legitimate hawker stall, kopitiam, cafe, or restaurant within walking distance** of where you are in Singapore.

---

## ✨ Key Features

- **Pastel HDB Void Deck Aesthetic:** Illustrated void deck pillars with half-height pastel peach dado paint, `BLK 888` signplate, terrazzo mosaic floor tiles, warm afternoon sunbeams, and subtle local Easter eggs (stone chess table, community noticeboard, void deck letterboxes).
- **Tactile 3-Step Gachapon Gameplay Loop:**
  1. **Insert Coin:** Start with **3 Makan Coins** per session (plus playful free refills when you hit 0). Watch the coin clink right into the slot!
  2. **Twist the Handle 360°:** Tap *or* drag the cross-handle clockwise for rhythmic mechanical ratchet clicks while colorful capsules bounce inside the clear dome.
  3. **Crack Open & Confetti Reveal:** Tap the dropped capsule to split its shells apart in a burst of pastel confetti.
- **Capsule Rarity Tiers:**
  - 🟢 **Mint Green (`$`):** Budget / Hawker Centres / Kopitiams
  - 🔵 **Pastel Blue (`$$`):** Casual Dining / Shophouse Cafes
  - 🟡 **Butter Gold (`$$$`):** Restaurants / Treat Yourself
  - 🌈 **Pastel Rainbow (`★ Rare`):** Top-rated nearby local gems (`4.5★+` with strong review counts)
- **Privacy-First Location & Singapore Fallback:**
  - Never triggers `navigator.geolocation` automatically on page load.
  - Transparent consent screen explaining that coordinates are used strictly in real time and **never stored on any server**.
  - Built-in picker for **24 popular Singapore MRT stations** and any **6-digit Singapore postal code / neighborhood**.
- **Pre-Spin Singapore Filters:**
  - **Walking Distance:** `"Lazy Walk"` (~800m / ~10 mins) vs `"Willing to Walk"` (~1.8 km / ~20 mins)
  - **Budget:** `Any` / `$` / `$$` / `$$$`
  - **Dietary & Time Modes:** `Halal-friendly`, `Vegetarian`, and `Supper Mode`
- **No-Repeat Session Memory:** Tracks recently rolled places in `localStorage` so re-spinning won't immediately repeat the same spot.
- **Synthesized Web Audio SFX:** Pure Web Audio API synthesized coin clinks, mechanical crank clicks, hollow capsule thuds, and celebratory crack-open chimes with a persistent Mute/Unmute toggle—zero external audio files required.
- **Out-of-the-Box Demo Mode:** Runs seamlessly without an API key using 30+ curated real Singapore eateries across Central, East, North-East, North, and West Singapore, complete with real coordinates, Singapore Time (`Asia/Singapore`) opening checks, embedded Google Maps, and walking times.

---

## 🛠️ Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) (App Router, TypeScript)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **Animations:** [Framer Motion](https://www.framer.com/motion/) + `canvas-confetti`
- **Icons:** [Lucide React](https://lucide.dev/)
- **Audio:** Browser-native Web Audio API Synthesizer
- **APIs (Server-Side Protected):** Google Places API (New), Google Routes API, Google Geocoding API, and Google Maps Embed API

---

## 🚀 Quick Start (Local Development)

```bash
# 1. Clone the repository
git clone https://github.com/kqwellnewtothis/Igatchaeats.git
cd Igatchaeats

# 2. Install dependencies
npm install

# 3. Copy environment template
cp .env.example .env.local

# 4. Start the development server
npm run dev
```

Open `http://localhost:3000` in your browser!
*(If `.env.local` has no `GOOGLE_MAPS_API_KEY` yet, Igatchaeats automatically displays the `"Demo Mode (Sample SG Data)"` badge and works out of the box!)*

---

## 🔑 Setting Up Google Cloud APIs & `.env.local`

To switch from **Demo Mode** to **Live Singapore Google Maps Data**, enable the four required Google Maps Platform APIs in Google Cloud Console:

### Step 1: Create a Google Cloud Project & Enable Billing
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (e.g., `igatchaeats-sg`) and attach a billing account (Google provides a $200/month free Maps Platform credit tier).

### Step 2: Enable the 4 Required APIs
Open **APIs & Services → Library** and enable each of these four APIs:
1. **Places API (New)** — used by `POST /api/gacha` (`places:searchNearby`) and `GET /api/photo` (server-side photo proxy) to find currently open (`businessStatus === "OPERATIONAL"` & `currentOpeningHours.openNow === true`) food spots.
2. **Routes API** — used by `POST /api/gacha` (`directions/v2:computeRoutes` with `WALK` travel mode) to compute real pedestrian walking time and distance.
3. **Geocoding API** — used by `GET /api/geocode` to geocode 6-digit Singapore postal codes and neighborhoods.
4. **Maps Embed API** — used to display the interactive walking map directly inside the Reveal Card modal.

### Step 3: Create & Restrict Your API Keys
Go to **APIs & Services → Credentials → Create Credentials → API Key**:

1. **Server Key (`GOOGLE_MAPS_API_KEY`) — Secret, Server-Only:**
   - Under *API restrictions*, restrict this key to: **Places API (New)**, **Routes API**, and **Geocoding API**.
   - Keep *Application restrictions* set to `None` (or your server IP) — **never** expose this key in `NEXT_PUBLIC_*` variables. All requests using `GOOGLE_MAPS_API_KEY` stay strictly inside Next.js server routes (`/api/gacha`, `/api/photo`, `/api/geocode`).
2. **Optional Browser Embed Key (`NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY`):**
   - If you want the embedded iframe map to render the `maps/embed/v1/directions` walking route polyline, create a **second** key restricted under *Application restrictions* to **Websites (HTTP referrers)** (e.g. `http://localhost:3000/*` and your production domain) and under *API restrictions* strictly to **Maps Embed API** only.
   - If you leave `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY` blank, Igatchaeats automatically renders a clean keyless embedded Google Map pin so your server key never touches the browser.

### Step 4: Configure `.env.local`

Edit `.env.local` in the project root (already ignored by `.gitignore`):

```env
GOOGLE_MAPS_API_KEY=your_server_side_google_maps_api_key_here
NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY=your_optional_http_referrer_restricted_embed_key
```

Restart `npm run dev` — the `"Demo Mode"` badge will disappear and rolls will query live Singapore establishments!

---

## 📁 Project Structure

```text
Igatchaeats/
├── .env.example                 # Template for environment variables
├── .github/workflows/
│   └── deploy-pages.yml         # Automated GitHub Pages static Demo Mode deployment
├── public/images/food/          # Custom pastel-illustrated Singapore food artwork
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── gacha/route.ts   # Server route: Places API (New) + Routes API + Demo fallback
    │   │   ├── geocode/route.ts # Server route: SG Postal Code & Neighborhood Geocoding
    │   │   ├── photo/route.ts   # Server route: Proxies Places photos to hide API key
    │   │   └── status/route.ts  # Server route: Boolean check for Demo Mode badge
    │   ├── globals.css          # Pastel HDB Void Deck design tokens & tactile ink borders
    │   ├── icon.svg             # Custom pastel gachapon capsule icon
    │   ├── layout.tsx           # Root typography (Fredoka, Plus Jakarta Sans, Space Mono)
    │   └── page.tsx             # Main interactive gameplay stage & session memory
    ├── components/
    │   ├── FilterBar.tsx        # Distance, Budget, Halal, Vegetarian & Supper Mode pills
    │   ├── GachaponMachine.tsx  # Illustrated 2D gachapon machine + Framer Motion physics
    │   ├── LocationModal.tsx    # Privacy-first consent screen + SG MRT & Postal picker
    │   ├── RevealModal.tsx      # Rolled food card, embedded Google Map & Walk/Share actions
    │   └── VoidDeckScene.tsx    # Responsive SVG/CSS Singapore HDB void deck illustration
    └── lib/
        ├── clientApi.ts         # Unified client fetcher for server API & static Pages export
        ├── demoPlaces.ts        # Curated real Singapore food spots & Asia/Singapore hours
        ├── singapore.ts         # SG bounds, Haversine walk math, 24 MRTs & 82 postal sectors
        ├── sound.ts             # Pure Web Audio API synthesized sound effects engine
        └── types.ts             # Shared TypeScript interfaces
```

---

## 🌐 Deployment

- **Full-Stack Live Mode (Vercel / Node Server):** Import `kqwellnewtothis/Igatchaeats` into Vercel (or any Node host running `npm run build && npm start`) and add `GOOGLE_MAPS_API_KEY` in Environment Variables to power live server-side Google Places & Routes rolls.
- **GitHub Pages Interactive Preview:** Every push to `main` triggers `.github/workflows/deploy-pages.yml`, publishing a zero-key interactive build (`GITHUB_PAGES=true`) powered by the curated Singapore Demo Mode dataset at `https://kqwellnewtothis.github.io/Igatchaeats/`.
