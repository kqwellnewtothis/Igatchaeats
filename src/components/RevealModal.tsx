"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bus,
  Camera,
  CarTaxiFront,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ImageOff,
  Clock,
  Copy,
  ExternalLink,
  Footprints,
  Globe,
  MapPin,
  MessageSquareQuote,
  Phone,
  RotateCcw,
  Share2,
  Star,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  resolveRealStorePhoto,
  type RealStorePhotoResult,
} from "@/lib/realPhoto";
import { formatMeters, TRANSPORT_MODE_SPEC } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type {
  DayBusinessHours,
  GachaRollResponse,
  RolledEateryReceipt,
  TransportMode,
  UserLocation,
} from "@/lib/types";

interface RevealModalProps {
  receipt: RolledEateryReceipt | null;
  userLocation: UserLocation | null;
  selectedTransportMode: TransportMode;
  totalMatchingInRadius?: number;
  cycleReset?: boolean;
  /** Where this roll came from, for the live/offline diagnostic pill. */
  rollSource?: GachaRollResponse["source"];
  onSpinAgain: () => void;
}

type MediaTab = "photo" | "streetview" | "map";
const DAY_TABS: Array<DayBusinessHours["short"]> = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

export function RevealModal({
  receipt,
  userLocation,
  selectedTransportMode,
  totalMatchingInRadius,
  cycleReset,
  rollSource,
  onSpinAgain,
}: RevealModalProps) {
  const [photoResult, setPhotoResult] = useState<RealStorePhotoResult | null>(
    null
  );
  const [photoLoading, setPhotoLoading] = useState(true);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  // Quota-friendly lazy loading: only photos the user has navigated to are
  // mounted/fetched. Photo #1 (index 0) is always requested on open.
  const [requestedPhotoIdxs, setRequestedPhotoIdxs] = useState<number[]>([0]);
  const [mediaTab, setMediaTab] = useState<MediaTab>("streetview");
  const [hoursExpanded, setHoursExpanded] = useState(false);
  const [crowdDay, setCrowdDay] = useState<DayBusinessHours["short"]>("Fri");
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!receipt) return;

    // Reset per-receipt view state in a microtask so this effect never calls
    // setState synchronously in its body (react-hooks/set-state-in-effect).
    // The Store Photo tab is always the default: it shows the real Google hero
    // photo, or an honest empty frame if the stall has none.
    const todayShort = receipt.popularTimes.todayShort;
    queueMicrotask(() => {
      if (cancelled) return;
      setPhotoResult(null);
      setPhotoLoading(true);
      setActivePhotoIdx(0);
      setRequestedPhotoIdxs([0]);
      setMediaTab("photo");
      setHoursExpanded(false);
      setCrowdDay(todayShort);
      setCopiedAddr(false);
      setCopiedShare(false);
    });

    resolveRealStorePhoto(receipt)
      .then((res) => {
        if (cancelled) return;
        if (res && res.imageUrls.length > 0) {
          setPhotoResult(res);
        }
        setPhotoLoading(false);
      })
      .catch(() => {
        if (!cancelled) setPhotoLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [receipt]);

  if (!receipt || !userLocation) return null;

  const { travel, popularTimes } = receipt;
  const activeBars = popularTimes.byDay[crowdDay] || new Array(18).fill(0);
  const isViewingTodayCrowd = crowdDay === popularTimes.todayShort;

  const photoCount = photoResult?.imageUrls.length ?? 0;

  // Navigate the carousel and mark the target photo as requested so its <img>
  // mounts/fetches only once the user actually reaches it.
  const goToPhoto = (idx: number) => {
    if (idx < 0 || idx >= photoCount) return;
    setActivePhotoIdx(idx);
    setRequestedPhotoIdxs((prev) =>
      prev.includes(idx) ? prev : [...prev, idx]
    );
  };

  const buildDirectionsUrl = (mode: "walking" | "transit" | "driving") => {
    const params = new URLSearchParams({
      api: "1",
      origin: `${userLocation.lat},${userLocation.lng}`,
      destination: `${receipt.lat},${receipt.lng}`,
      travelmode: mode,
    });
    if (receipt.googlePlaceId) {
      params.set("destination_place_id", receipt.googlePlaceId);
    }
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  };

  const primaryGoogleTravelMode =
    TRANSPORT_MODE_SPEC[selectedTransportMode].googleTravelMode;
  const primaryDirectionsUrl = buildDirectionsUrl(primaryGoogleTravelMode);

  const googleStoreDirectoryUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${receipt.cleanStoreName} ${receipt.address}`
  )}`;

  const googlePhotosSearchUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(
    `"${receipt.cleanStoreName}" ${receipt.venue || receipt.area} Singapore food`
  )}`;

  // Live Google Maps 360° Street View camera right outside the store's exact OneMap coordinates
  const streetViewEmbedUrl = `https://www.google.com/maps?layer=c&cbll=${receipt.lat},${receipt.lng}&cbp=12,0,0,0,0&output=svembed`;

  // Live Google Business Directory Map Pin at Zoom 18
  const directoryMapEmbedUrl = (() => {
    const embedKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim();
    if (embedKey) {
      const dest = receipt.googlePlaceId
        ? `place_id:${receipt.googlePlaceId}`
        : `${receipt.lat},${receipt.lng}`;
      return `https://www.google.com/maps/embed/v1/directions?key=${encodeURIComponent(
        embedKey
      )}&origin=${userLocation.lat},${userLocation.lng}&destination=${encodeURIComponent(
        dest
      )}&mode=${primaryGoogleTravelMode}`;
    }
    return `https://www.google.com/maps?hl=en&q=${encodeURIComponent(
      `${receipt.cleanStoreName}, ${receipt.address}`
    )}&z=18&output=embed`;
  })();

  const handleCopyAddress = async () => {
    soundEngine.playUiTap();
    const full = [
      receipt.name,
      receipt.unit ? `Unit ${receipt.unit}` : "",
      receipt.address,
    ]
      .filter(Boolean)
      .join(", ");
    try {
      await navigator.clipboard.writeText(full);
    } catch {
      // ignore
    }
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 2000);
  };

  // Ready-to-paste WhatsApp/Telegram makan invite. Contains every brief-required
  // field: stall name, star rating, price RANGE band ($/$$/$$$), distance with
  // BOTH walking and transit (bus/MRT) ETA, and a direct Google Maps link.
  const handleShareReceipt = async () => {
    soundEngine.playUiTap();
    const text = [
      `🧾 Makan plan from Igatchaeats!`,
      `📍 ${receipt.cleanStoreName}${receipt.unit ? ` (${receipt.unit})` : ""}`,
      `🏢 ${receipt.address}`,
      `⭐ ${receipt.rating.toFixed(1)}/5 (${receipt.reviewCount.toLocaleString()} reviews)`,
      `💰 ${receipt.priceSymbol} · ~S$${receipt.pricePax}/pax`,
      `🚶 Walk ${travel.walkMinutes} min (${formatMeters(travel.walkMeters)}) · 🚌 Bus/MRT ${travel.busMinutes} min`,
      `🗺️ Google Maps: ${primaryDirectionsUrl}`,
    ].join("\n");

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${receipt.cleanStoreName} · Igatchaeats`,
          text,
          url: primaryDirectionsUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2400);
  };

  return (
    <AnimatePresence>
      <motion.div
        id="reveal-modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => {
          soundEngine.playUiTap();
          onSpinAgain();
        }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/52 backdrop-blur-[2px] p-2.5 sm:p-5"
      >
        {/* Unfolding Thermal Google-Directory Receipt (tapping outside dismisses!) */}
        <motion.div
          id="reveal-receipt-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-store-name"
          initial={{ opacity: 0, y: 42, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 28, scale: 0.94 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative flex w-full max-w-[456px] flex-col max-h-[90dvh]"
        >
          {/* Serrated Paper Top */}
          <div className="receipt-zigzag-top shrink-0" />

          {/* Scrollable Thermal Google-Directory Body */}
          <div className="receipt-surface overflow-y-auto px-4 sm:px-5 py-3.5 space-y-3.5">
            {/* 1. RECEIPT SLIP META HEADER */}
            <div className="flex items-start justify-between border-b border-dashed border-neutral-400 pb-2">
              <div className="font-receipt text-[10px] leading-tight text-neutral-600 space-y-0.5">
                <div className="font-bold text-neutral-900 tracking-wider text-[11px]">
                  IGATCHAEATS · GOOGLE DIRECTORY RECEIPT
                </div>
                <div>
                  #{receipt.receiptNo} · {receipt.issuedAtSgt}
                </div>
                <div className="truncate max-w-[320px]">
                  ORIGIN: S{userLocation.postal} ({userLocation.label.toUpperCase()})
                </div>
              </div>

              <div className="flex shrink-0 items-start gap-1.5">
                {/* Diagnostic data-source pill: Live Google Places vs Offline SG
                    Snapshot, driven by the real roll source. When live, it makes
                    clear the Vercel Google Places key is active. */}
                {rollSource &&
                  (rollSource === "google_places_live" ? (
                    <span
                      id="roll-source-pill"
                      title="This roll used the live Google Places API (Vercel API key active)."
                      className="inline-flex items-center gap-1 rounded border border-emerald-600/60 bg-emerald-50 px-1.5 py-0.5 font-receipt text-[9px] font-bold text-emerald-800"
                    >
                      <Wifi className="h-3 w-3" />
                      LIVE PLACES
                    </span>
                  ) : (
                    <span
                      id="roll-source-pill"
                      title="This roll used the offline Singapore dataset snapshot (no live Google Places API)."
                      className="inline-flex items-center gap-1 rounded border border-neutral-400/70 bg-neutral-100 px-1.5 py-0.5 font-receipt text-[9px] font-bold text-neutral-600"
                    >
                      <WifiOff className="h-3 w-3" />
                      OFFLINE SNAPSHOT
                    </span>
                  ))}

                <button
                  id="close-reveal-modal-btn"
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTap();
                    onSpinAgain();
                  }}
                  aria-label="Close receipt"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-neutral-400/70 bg-white/80 text-neutral-800 hover:bg-neutral-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 2. GOOGLE DIRECTORY HERO MEDIA: 360° STREET VIEW STOREFRONT · VERIFIED PHOTO · MAP PIN */}
            <div className="space-y-1.5">
              {/* Media Mode Selector Tabs */}
              <div className="flex items-center justify-between gap-1">
                <div className="inline-flex rounded-lg border border-neutral-300 bg-neutral-200/70 p-0.5 font-receipt text-[10px] font-bold">
                  <button
                    id="tab-media-photo"
                    type="button"
                    onClick={() => setMediaTab("photo")}
                    className={`rounded-md px-2 py-1 transition cursor-pointer ${
                      mediaTab === "photo"
                        ? "bg-neutral-900 text-[#FAF8F2]"
                        : "text-neutral-700 hover:text-neutral-950"
                    }`}
                  >
                    Store Photo
                  </button>
                  <button
                    id="tab-media-streetview"
                    type="button"
                    onClick={() => setMediaTab("streetview")}
                    className={`rounded-md px-2 py-1 transition cursor-pointer ${
                      mediaTab === "streetview"
                        ? "bg-neutral-900 text-[#FAF8F2]"
                        : "text-neutral-700 hover:text-neutral-950"
                    }`}
                  >
                    360° Storefront
                  </button>
                  <button
                    id="tab-media-map"
                    type="button"
                    onClick={() => setMediaTab("map")}
                    className={`rounded-md px-2 py-1 transition cursor-pointer ${
                      mediaTab === "map"
                        ? "bg-neutral-900 text-[#FAF8F2]"
                        : "text-neutral-700 hover:text-neutral-950"
                    }`}
                  >
                    Map Pin
                  </button>
                </div>

                <a
                  id="google-dish-photos-link"
                  href={googlePhotosSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-neutral-400 bg-white px-2 py-1 font-receipt text-[10px] font-bold text-neutral-900 hover:bg-neutral-100"
                >
                  <Camera className="h-3 w-3" />
                  Dish Photos ↗
                </a>
              </div>

              {/* Active Media Viewport */}
              <div className="relative h-44 sm:h-48 w-full overflow-hidden rounded-lg border border-neutral-400 bg-neutral-900">
                {mediaTab === "photo" && photoResult && photoCount > 0 ? (
                  <>
                    {/* Lazy carousel: only photos the user has navigated to are
                        mounted. Photo #1 loads on open; #2–#5 load on advance. */}
                    {photoResult.imageUrls.map((url, idx) =>
                      requestedPhotoIdxs.includes(idx) ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          key={url}
                          src={url}
                          alt={`${photoResult.caption} (${idx + 1})`}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
                            idx === activePhotoIdx
                              ? "opacity-100"
                              : "opacity-0 pointer-events-none"
                          }`}
                        />
                      ) : null
                    )}

                    {photoCount > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => goToPhoto(activePhotoIdx - 1)}
                          disabled={activePhotoIdx === 0}
                          aria-label="Previous photo"
                          className="absolute left-1.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => goToPhoto(activePhotoIdx + 1)}
                          disabled={activePhotoIdx === photoCount - 1}
                          aria-label="Next photo"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 rounded-full bg-black/60 px-2 py-1">
                          {photoResult.imageUrls.map((u, idx) => (
                            <button
                              key={u}
                              type="button"
                              onClick={() => goToPhoto(idx)}
                              aria-label={`Photo ${idx + 1}`}
                              className={`h-2 w-2 rounded-full cursor-pointer ${
                                idx === activePhotoIdx
                                  ? "bg-white"
                                  : "bg-white/40"
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                    <span className="absolute bottom-1.5 right-2 rounded bg-black/70 px-1.5 py-0.5 font-receipt text-[9px] text-neutral-200">
                      {photoResult.caption}
                    </span>
                  </>
                ) : mediaTab === "photo" && photoLoading ? (
                  /* Resolving the real Google photo server-side. */
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F4F1E8] px-4 text-center">
                    <Camera className="h-6 w-6 animate-pulse text-neutral-400" />
                    <p className="font-receipt text-[11px] font-bold text-neutral-600">
                      Loading Google Maps photo…
                    </p>
                  </div>
                ) : mediaTab === "photo" ? (
                  /* Honest thermal empty frame: this stall has no real Google
                     Maps photo. No streetview-as-photo or generic fallback. */
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F4F1E8] px-4 text-center">
                    <ImageOff className="h-6 w-6 text-neutral-400" />
                    <p className="font-receipt text-[11px] font-bold text-neutral-700">
                      No Google Maps photos for this stall yet.
                    </p>
                    <a
                      href={googleStoreDirectoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-neutral-400 bg-white px-2.5 py-1 font-receipt text-[10px] font-bold text-neutral-900 hover:bg-neutral-100"
                    >
                      <Camera className="h-3 w-3" />
                      View Photos on Google Maps ↗
                    </a>
                  </div>
                ) : mediaTab === "streetview" ? (
                  <iframe
                    title={`Google 360 Street View of ${receipt.cleanStoreName}`}
                    src={streetViewEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                    allowFullScreen
                  />
                ) : (
                  <iframe
                    title={`Google Directory Map of ${receipt.cleanStoreName}`}
                    src={directoryMapEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                    allowFullScreen
                  />
                )}
              </div>
            </div>

            {/* 3. STORE NAME, GOOGLE DIRECTORY RATING, PRICE TAG & FULL ADDRESS */}
            <div className="space-y-1.5 border-b-2 border-neutral-900 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-receipt text-[10px] font-bold uppercase tracking-wider text-neutral-600">
                  {receipt.categories.slice(0, 2).join(" · ")} · {receipt.area}
                </span>
                {receipt.unit && (
                  <span className="rounded-xs bg-neutral-900 px-2 py-0.5 font-receipt text-[10px] font-bold text-[#FAF8F2]">
                    UNIT {receipt.unit}
                  </span>
                )}
              </div>

              <h2
                id="receipt-store-name"
                className="font-display text-xl sm:text-[22px] font-bold leading-snug text-neutral-950"
              >
                {receipt.cleanStoreName}
              </h2>

              {/* Google Directory Rating Row: 4.4 ★★★★★ (186) · ~S$10/pax ($) */}
              <div className="flex flex-wrap items-center gap-2 font-receipt text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-neutral-950">
                  <span>{receipt.rating.toFixed(1)}</span>
                  <span className="inline-flex text-amber-500">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${
                          s <= Math.round(receipt.rating)
                            ? "fill-amber-500 text-amber-500"
                            : "text-neutral-300"
                        }`}
                      />
                    ))}
                  </span>
                  <span className="font-normal text-neutral-600">
                    ({receipt.reviewCount.toLocaleString()})
                  </span>
                </span>
                <span className="text-neutral-400">·</span>
                <span className="font-bold text-neutral-900">
                  ~S${receipt.pricePax}/pax ({receipt.priceSymbol})
                </span>
              </div>

              {receipt.venue &&
                receipt.venue.toLowerCase() !==
                  receipt.cleanStoreName.toLowerCase() && (
                  <div className="font-receipt text-xs font-bold text-[#0F7A3D]">
                    Located in: {receipt.venue}
                  </div>
                )}

              <div className="flex items-start justify-between gap-2 pt-0.5">
                <div className="flex items-start gap-1.5 font-receipt text-xs text-neutral-800">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-700" />
                  <span>{receipt.address}</span>
                </div>
                <button
                  id="copy-address-btn"
                  type="button"
                  onClick={handleCopyAddress}
                  className="shrink-0 inline-flex items-center gap-1 rounded border border-neutral-400 bg-white px-2 py-1 font-receipt text-[10px] font-bold text-neutral-800 hover:bg-neutral-100 cursor-pointer"
                >
                  {copiedAddr ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-700" />
                      COPIED
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      COPY
                    </>
                  )}
                </button>
              </div>

              {(receipt.phone || receipt.website) && (
                <div className="flex flex-wrap items-center gap-3 pt-1 font-receipt text-[11px]">
                  {receipt.phone && (
                    <a
                      href={`tel:${receipt.phone}`}
                      className="inline-flex items-center gap-1 font-semibold text-neutral-900 underline"
                    >
                      <Phone className="h-3 w-3" />
                      {receipt.phone}
                    </a>
                  )}
                  {receipt.website && (
                    <a
                      href={receipt.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-neutral-900 underline"
                    >
                      <Globe className="h-3 w-3" />
                      Website / Menu
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* 4. GOOGLE DIRECTORY BUSINESS HOURS (7-DAY MONDAY–SUNDAY SCHEDULE) */}
            <div className="rounded-lg border border-neutral-300 bg-white/75 p-2.5 font-receipt text-xs">
              <button
                id="toggle-business-hours-btn"
                type="button"
                onClick={() => setHoursExpanded((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-neutral-700" />
                  <span
                    className={`font-bold ${
                      receipt.isOpenNow ? "text-[#0D7D3E]" : "text-[#B81D1A]"
                    }`}
                  >
                    {receipt.openStatusText}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-neutral-600 shrink-0">
                  7-Day Hours
                  {hoursExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>

              {hoursExpanded && (
                <div className="mt-2 border-t border-dashed border-neutral-300 pt-2 space-y-1 text-[11px]">
                  {receipt.sevenDayHours.map((dh) => (
                    <div
                      key={dh.short}
                      className={`flex items-center justify-between ${
                        dh.isToday
                          ? "font-bold text-neutral-950 bg-amber-100/70 px-1.5 py-0.5 rounded"
                          : "text-neutral-700 px-1.5"
                      }`}
                    >
                      <span>
                        {dh.day}
                        {dh.isToday ? " (Today)" : ""}
                      </span>
                      <span>{dh.hours}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5. GOOGLE DIRECTORY "POPULAR TIMES" & LIVE CROWDEDNESS HISTOGRAM */}
            <div className="rounded-lg border border-neutral-300 bg-white/75 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-receipt text-[11px] font-bold text-neutral-900">
                  <Users className="h-3.5 w-3.5 text-neutral-700" />
                  POPULAR TIMES (CROWDEDNESS)
                </span>

                {/* Day Selector Pills */}
                <div className="flex gap-0.5">
                  {DAY_TABS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCrowdDay(d)}
                      className={`rounded px-1.5 py-0.5 font-receipt text-[9px] font-bold transition cursor-pointer ${
                        crowdDay === d
                          ? "bg-neutral-900 text-[#FAF8F2]"
                          : "text-neutral-600 hover:bg-neutral-200"
                      }`}
                    >
                      {d.slice(0, 2)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Busy Status Callout */}
              <div className="flex items-center justify-between text-[11px] font-receipt">
                <span className="inline-flex items-center gap-1.5 font-bold text-neutral-900">
                  {isViewingTodayCrowd && receipt.isOpenNow && (
                    <span className="inline-block h-2 w-2 rounded-full bg-rose-600 animate-pulse" />
                  )}
                  {isViewingTodayCrowd
                    ? popularTimes.liveSummary
                    : `${crowdDay} typical crowd pattern`}
                </span>
              </div>

              {/* 18-Hour Crowdedness Bar Chart (6 AM – 11 PM) */}
              <div className="pt-1">
                <div
                  aria-label="Hourly crowdedness bar chart from 6am to 11pm"
                  className="grid items-end gap-[3px] h-14 px-0.5 border-b border-neutral-300"
                  style={{ gridTemplateColumns: "repeat(18, minmax(0, 1fr))" }}
                >
                  {activeBars.map((pct, idx) => {
                    const hour24 = 6 + idx;
                    const isCurrentHour =
                      isViewingTodayCrowd &&
                      hour24 === popularTimes.currentHourSgt;
                    const heightPct = pct === 0 ? 4 : Math.max(12, pct);
                    return (
                      <div
                        key={hour24}
                        title={`${
                          hour24 === 12
                            ? "12p"
                            : hour24 > 12
                            ? `${hour24 - 12}p`
                            : `${hour24}a`
                        }: ${pct}% busy`}
                        className="flex h-full items-end justify-center"
                      >
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-[2px] transition-all ${
                            pct === 0
                              ? "bg-neutral-300/50"
                              : isCurrentHour
                              ? "bg-[#D92B27]"
                              : "bg-[#4A80C8]/80"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1 flex justify-between font-receipt text-[9px] text-neutral-500">
                  <span>6a</span>
                  <span>9a</span>
                  <span>12p</span>
                  <span>3p</span>
                  <span>6p</span>
                  <span>9p</span>
                  <span>11p</span>
                </div>
              </div>

              <p className="font-receipt text-[10px] text-neutral-600">
                {popularTimes.waitAndSpendNote}
              </p>
            </div>

            {/* 6. GOOGLE-STYLE REVIEWS SUMMARY, ASPECT SCORES & REAL DINER REVIEWS */}
            <div className="rounded-lg border border-neutral-300 bg-white/75 p-2.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-receipt text-[11px] font-bold text-neutral-900">
                  <BarChart3 className="h-3.5 w-3.5 text-neutral-700" />
                  DINER RATINGS &amp; REVIEWS
                </span>
                <a
                  href={googleStoreDirectoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-receipt text-[10px] font-bold text-neutral-800 underline hover:text-black"
                >
                  Google Directory ↗
                </a>
              </div>

              {/* 5-Aspect Breakdown Pills */}
              <div className="grid grid-cols-5 gap-1 font-receipt text-center">
                {(
                  [
                    ["Food", receipt.aspects.food],
                    ["Value", receipt.aspects.value],
                    ["Portion", receipt.aspects.portion],
                    ["Service", receipt.aspects.service],
                    ["Vibe", receipt.aspects.ambience],
                  ] as const
                ).map(([label, score]) => (
                  <div
                    key={label}
                    className="rounded border border-neutral-300/80 bg-[#FAF8F2] py-1 px-0.5"
                  >
                    <div className="text-[11px] font-bold text-neutral-950">
                      {score.toFixed(1)}
                    </div>
                    <div className="text-[9px] text-neutral-600">{label}</div>
                  </div>
                ))}
              </div>

              {/* Real Singapore Customer Reviews */}
              {receipt.reviews && receipt.reviews.length > 0 ? (
                <div className="space-y-2 pt-0.5">
                  {receipt.reviews.map((rev, idx) => (
                    <div
                      key={`${rev.au}-${idx}`}
                      className="rounded border border-neutral-300/70 bg-[#FAF8F2] p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 font-receipt text-[10px]">
                        <span className="font-bold text-neutral-900 truncate">
                          {rev.au}
                        </span>
                        <span className="shrink-0 text-amber-600 font-bold">
                          ★ {rev.st.toFixed(1)}{" "}
                          <span className="font-normal text-neutral-500">
                            · {rev.dt}
                          </span>
                        </span>
                      </div>
                      {rev.ti && (
                        <div className="font-display text-xs font-bold text-neutral-900">
                          {rev.ti}
                        </div>
                      )}
                      <p className="text-[11px] text-neutral-700 leading-relaxed">
                        {rev.tx}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded bg-[#FAF8F2] p-2 text-[11px] text-neutral-700">
                  <MessageSquareQuote className="h-4 w-4 shrink-0 text-neutral-500" />
                  <span>
                    Rated ★ {receipt.rating.toFixed(1)} across{" "}
                    {receipt.reviewCount} Singapore diner ratings. Tap{" "}
                    <a
                      href={googleStoreDirectoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold underline"
                    >
                      Google Directory
                    </a>{" "}
                    for latest customer reviews.
                  </span>
                </div>
              )}
            </div>

            {/* 7. MULTI-MODAL SINGAPORE ROUTE OPTIONS (WALK · BUS/MRT · CAR/TAXI) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-receipt text-[10px] font-bold text-neutral-600">
                <span>GETTING THERE FROM S{userLocation.postal}</span>
                <span>
                  {typeof totalMatchingInRadius === "number"
                    ? `1 OF ${totalMatchingInRadius} IN RING`
                    : formatMeters(travel.straightMeters)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 font-receipt">
                <a
                  id="receipt-walk-route-btn"
                  href={buildDirectionsUrl("walking")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex flex-col items-center rounded border p-2 text-center transition ${
                    primaryGoogleTravelMode === "walking"
                      ? "border-neutral-900 bg-neutral-900 text-[#FAF8F2]"
                      : "border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100"
                  }`}
                >
                  <Footprints className="h-3.5 w-3.5 mb-0.5" />
                  <span className="text-[11px] font-bold">
                    {travel.walkMinutes} min
                  </span>
                  <span className="text-[9px] opacity-80">
                    Walk · {formatMeters(travel.walkMeters)}
                  </span>
                </a>

                <a
                  id="receipt-bus-route-btn"
                  href={buildDirectionsUrl("transit")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex flex-col items-center rounded border p-2 text-center transition ${
                    primaryGoogleTravelMode === "transit"
                      ? "border-neutral-900 bg-neutral-900 text-[#FAF8F2]"
                      : "border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100"
                  }`}
                >
                  <Bus className="h-3.5 w-3.5 mb-0.5" />
                  <span className="text-[11px] font-bold">
                    {travel.busMinutes} min
                  </span>
                  <span className="text-[9px] opacity-80">
                    Bus/MRT · ~{travel.busStops} stops
                  </span>
                </a>

                <a
                  id="receipt-taxi-route-btn"
                  href={buildDirectionsUrl("driving")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex flex-col items-center rounded border p-2 text-center transition ${
                    primaryGoogleTravelMode === "driving"
                      ? "border-neutral-900 bg-neutral-900 text-[#FAF8F2]"
                      : "border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100"
                  }`}
                >
                  <CarTaxiFront className="h-3.5 w-3.5 mb-0.5" />
                  <span className="text-[11px] font-bold">
                    {travel.taxiMinutes} min
                  </span>
                  <span className="text-[9px] opacity-80">
                    Car · {travel.taxiFareRange}
                  </span>
                </a>
              </div>
            </div>

            {/* 8. THERMAL BARCODE & PRIMARY ACTIONS */}
            <div className="pt-1 space-y-2 border-t border-dashed border-neutral-400">
              <div className="flex flex-col items-center pt-0.5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 22"
                  className="h-5 w-44 fill-neutral-900 opacity-85"
                >
                  {[
                    2, 6, 12, 15, 22, 28, 31, 38, 44, 48, 53, 60, 66, 70, 77,
                    82, 88, 94, 98, 105, 111, 115, 122, 128, 134, 138, 145, 151,
                    156, 162, 168, 173, 180, 186, 192, 196, 203, 209, 214,
                  ].map((x, idx) => (
                    <rect
                      key={x}
                      x={x}
                      y={0}
                      width={idx % 3 === 0 ? 3 : idx % 2 === 0 ? 2 : 1.2}
                      height={22}
                    />
                  ))}
                </svg>
                <span className="mt-0.5 font-receipt text-[9px] tracking-[0.22em] text-neutral-500">
                  {receipt.postal ? `SG-${receipt.postal}` : receipt.id.toUpperCase()}
                  {cycleReset ? " · NEW CYCLE" : ""}
                </span>
              </div>

              <a
                id="walk-there-gmaps-btn"
                href={primaryDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => soundEngine.playUiTap()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#129E50] px-4 py-3 font-display text-sm sm:text-base font-bold text-white shadow-md hover:bg-[#0F8A45] transition"
              >
                Route in Google Maps
                <ExternalLink className="h-4 w-4" />
              </a>

              <div className="grid grid-cols-2 gap-2">
                <button
                  id="share-roll-btn"
                  type="button"
                  onClick={handleShareReceipt}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-400 bg-white px-3 py-2.5 font-display text-xs sm:text-sm font-bold text-neutral-900 hover:bg-neutral-100 cursor-pointer transition"
                >
                  {copiedShare ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-700" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4" />
                      Share Receipt
                    </>
                  )}
                </button>

                <button
                  id="spin-again-btn"
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTap();
                    onSpinAgain();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-2.5 font-display text-xs sm:text-sm font-bold text-[#FAF8F2] hover:bg-neutral-800 cursor-pointer transition"
                >
                  <RotateCcw className="h-4 w-4" />
                  Pull Another
                </button>
              </div>
            </div>
          </div>

          {/* Serrated Paper Bottom */}
          <div className="receipt-zigzag-bottom shrink-0" />
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
