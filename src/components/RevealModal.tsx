"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bus,
  CarTaxiFront,
  Check,
  Copy,
  ExternalLink,
  Footprints,
  Globe,
  ImageIcon,
  Phone,
  RotateCcw,
  Share2,
  X,
} from "lucide-react";
import {
  resolveRealStorePhoto,
  type RealStorePhotoResult,
} from "@/lib/realPhoto";
import { formatMeters, TRANSPORT_MODE_SPEC } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type {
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
  onSpinAgain: () => void;
}

export function RevealModal({
  receipt,
  userLocation,
  selectedTransportMode,
  totalMatchingInRadius,
  cycleReset,
  onSpinAgain,
}: RevealModalProps) {
  const [photoResult, setPhotoResult] = useState<RealStorePhotoResult | null>(
    null
  );
  const [photoLoading, setPhotoLoading] = useState<boolean>(false);
  const [photoFailed, setPhotoFailed] = useState<boolean>(false);
  const [copiedAddr, setCopiedAddr] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [showAllHours, setShowAllHours] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    if (!receipt) return;

    setPhotoResult(null);
    setPhotoFailed(false);
    setPhotoLoading(true);
    setCopiedAddr(false);
    setCopiedShare(false);
    setShowAllHours(false);

    resolveRealStorePhoto(receipt)
      .then((res) => {
        if (!cancelled) {
          setPhotoResult(res);
          setPhotoLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPhotoLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [receipt]);

  if (!receipt || !userLocation) return null;

  const { travel } = receipt;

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

  // Direct Google Maps Business Page & Store Photos Search
  const googleStoreListingUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${receipt.cleanStoreName} ${receipt.address}`
  )}`;

  const googleStoreImagesUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(
    `${receipt.cleanStoreName} ${receipt.venue || receipt.area} Singapore`
  )}`;

  // Live Zoom-18 Google Maps Named Store Embed
  const embedMapUrl = (() => {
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
    const storeQuery = `${receipt.cleanStoreName}, ${receipt.address}`;
    return `https://maps.google.com/maps?hl=en&q=${encodeURIComponent(
      storeQuery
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
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 2000);
    } catch {
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 2000);
    }
  };

  const handleShareReceipt = async () => {
    soundEngine.playUiTap();
    const text = [
      `🧾 IGATCHAEATS MAKAN RECEIPT (${receipt.receiptNo})`,
      `📍 ${receipt.name}${receipt.unit ? ` (${receipt.unit})` : ""}`,
      `🏢 ${receipt.address}`,
      `💵 ~S$${receipt.pricePax}/pax (${receipt.priceSymbol}) · ★ ${receipt.rating.toFixed(1)}`,
      `🕒 ${receipt.openStatusText}`,
      `🚶 Walk: ${travel.walkMinutes} min (${formatMeters(travel.walkMeters)}) | 🚌 Bus: ${travel.busMinutes} min | 🚕 Cab: ${travel.taxiMinutes} min (${travel.taxiFareRange})`,
      `🗺️ Directions: ${primaryDirectionsUrl}`,
    ].join("\n");

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Makan Receipt · ${receipt.cleanStoreName}`,
          text,
          url: primaryDirectionsUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2400);
    }
  };

  const dietaryFlags = [
    receipt.isHawker ? "HAWKER / KOPITIAM" : "RESTAURANT / CAFE",
    receipt.isHalal ? "HALAL" : null,
    receipt.isVegetarian ? "VEGETARIAN" : null,
    receipt.isSupper ? "LATE-NIGHT / SUPPER" : null,
  ].filter(Boolean) as string[];

  return (
    <AnimatePresence>
      <motion.div
        id="reveal-modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2.5 sm:p-5"
      >
        {/* Thermal Receipt Unrolling Container */}
        <motion.div
          id="reveal-receipt-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-store-name"
          initial={{ opacity: 0, y: -36, scaleY: 0.72 }}
          animate={{ opacity: 1, y: 0, scaleY: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.96 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: "top center" }}
          className="relative flex w-full max-w-[440px] flex-col max-h-[93vh]"
        >
          {/* Top Serrated Paper Edge */}
          <div className="receipt-zigzag-top shrink-0" />

          {/* Main Thermal Paper Slip */}
          <div className="receipt-surface overflow-y-auto px-4 sm:px-5 py-3.5 space-y-3">
            {/* Close Button */}
            <div className="flex items-start justify-between border-b border-dashed border-neutral-400 pb-2.5">
              <div className="font-receipt text-[10px] leading-tight text-neutral-600 space-y-0.5">
                <div className="font-bold text-neutral-900 tracking-wider text-[11px]">
                  IGATCHAEATS · SG MAKAN DISPATCH
                </div>
                <div>
                  SLIP #{receipt.receiptNo} · {receipt.issuedAtSgt}
                </div>
                <div className="truncate max-w-[310px]">
                  FROM: {userLocation.label.toUpperCase()}
                </div>
              </div>

              <button
                id="close-reveal-modal-btn"
                type="button"
                onClick={() => {
                  soundEngine.playUiTap();
                  onSpinAgain();
                }}
                aria-label="Close receipt"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-neutral-400/70 bg-white/70 text-neutral-800 hover:bg-neutral-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* FULL STORE / LOCATION IDENTITY BLOCK */}
            <div className="space-y-1.5 border-b-2 border-neutral-900 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-receipt text-[10px] font-bold uppercase tracking-wider text-neutral-600">
                  {receipt.area}
                  {typeof totalMatchingInRadius === "number"
                    ? ` · 1 OF ${totalMatchingInRadius} IN RANGE`
                    : ""}
                </span>

                {receipt.unit && (
                  <span className="rounded-xs border border-neutral-900 bg-neutral-900 px-2 py-0.5 font-receipt text-[11px] font-bold text-[#FAF8F2]">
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

              {receipt.venue &&
                receipt.venue.toLowerCase() !==
                  receipt.cleanStoreName.toLowerCase() && (
                  <div className="font-receipt text-xs font-bold text-[#0F7A3D]">
                    @ {receipt.venue}
                  </div>
                )}

              {/* Full Street Address & 6-Digit Postal Code + Copy */}
              <div className="flex items-start justify-between gap-2 pt-0.5">
                <p className="font-receipt text-xs text-neutral-800 leading-relaxed">
                  {receipt.address}
                </p>
                <button
                  id="copy-address-btn"
                  type="button"
                  onClick={handleCopyAddress}
                  title="Copy full address"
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
            </div>

            {/* ACTUAL STORE / VENUE PHOTOGRAPH (ZERO AI PHOTOS) */}
            <div className="space-y-1.5">
              {photoLoading && (
                <div className="flex h-40 w-full items-center justify-center rounded border border-neutral-300 bg-neutral-200/70 font-receipt text-[11px] text-neutral-600 animate-pulse">
                  Fetching actual Singapore location photo...
                </div>
              )}

              {!photoLoading && photoResult && !photoFailed && (
                <div className="overflow-hidden rounded border border-neutral-800/35 bg-neutral-900">
                  <div className="relative h-44 w-full overflow-hidden bg-neutral-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoResult.imageUrl}
                      alt={photoResult.caption}
                      referrerPolicy="no-referrer"
                      onError={() => setPhotoFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-neutral-900 px-2.5 py-1 text-[10px] font-receipt text-neutral-300">
                    <span className="truncate">{photoResult.caption}</span>
                    <a
                      href={googleStoreImagesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-amber-300 underline hover:text-amber-200"
                    >
                      More Store Photos ↗
                    </a>
                  </div>
                </div>
              )}

              {/* Direct Google Storefront & Food Photos Links */}
              <div className="flex items-center justify-between gap-2">
                <a
                  id="google-store-listing-link"
                  href={googleStoreListingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded border border-neutral-400 bg-white px-2.5 py-1.5 font-receipt text-[10px] font-bold text-neutral-900 hover:bg-neutral-100"
                >
                  <ExternalLink className="h-3 w-3" />
                  Google Maps Store Listing
                </a>
                <a
                  id="google-store-photos-link"
                  href={googleStoreImagesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded border border-neutral-400 bg-white px-2.5 py-1.5 font-receipt text-[10px] font-bold text-neutral-900 hover:bg-neutral-100"
                >
                  <ImageIcon className="h-3 w-3" />
                  Google Store &amp; Dish Photos
                </a>
              </div>
            </div>

            {/* RECEIPT ITEMIZED DETAILS TABLE */}
            <div className="border-y border-dashed border-neutral-400 py-2.5 font-receipt text-xs space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-neutral-600">EST. PRICE / PAX</span>
                <span className="font-bold text-neutral-950 text-sm">
                  ~S${receipt.pricePax}.00 ({receipt.priceSymbol})
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-neutral-600">CUISINE</span>
                <span className="text-right font-semibold text-neutral-900">
                  {receipt.categories.join(" · ")}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-neutral-600">RATING</span>
                <span className="font-bold text-neutral-900">
                  ★ {receipt.rating.toFixed(1)} / 5.0
                  {receipt.userRatingCount
                    ? ` (${receipt.userRatingCount.toLocaleString()})`
                    : ""}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-neutral-600">STATUS (SGT)</span>
                <span
                  className={`font-bold ${
                    receipt.isOpenNow ? "text-[#0D7D3E]" : "text-[#B81D1A]"
                  }`}
                >
                  ● {receipt.openStatusText}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <span className="text-neutral-600 shrink-0">HOURS</span>
                <div className="text-right">
                  <span className="font-medium text-neutral-900">
                    {receipt.todayHours}
                  </span>
                  {receipt.hoursSchedule.includes("|") && (
                    <button
                      type="button"
                      onClick={() => setShowAllHours((s) => !s)}
                      className="ml-1.5 underline text-[10px] text-neutral-600 hover:text-neutral-900 cursor-pointer"
                    >
                      {showAllHours ? "hide week" : "full week"}
                    </button>
                  )}
                </div>
              </div>

              {showAllHours && receipt.hoursSchedule.includes("|") && (
                <div className="rounded bg-neutral-200/60 p-2 text-[10px] text-neutral-800 space-y-0.5">
                  {receipt.hoursSchedule.split("|").map((line) => (
                    <div key={line.trim()}>{line.trim()}</div>
                  ))}
                </div>
              )}

              {(receipt.phone || receipt.website) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  {receipt.phone && (
                    <a
                      href={`tel:${receipt.phone}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-900 underline"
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
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-900 underline truncate max-w-[200px]"
                    >
                      <Globe className="h-3 w-3 shrink-0" />
                      Official Website
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1 pt-1">
                {dietaryFlags.map((flag) => (
                  <span
                    key={flag}
                    className="rounded-xs border border-neutral-400 px-1.5 py-0.5 text-[9px] font-bold text-neutral-800 bg-white/60"
                  >
                    {flag}
                  </span>
                ))}
                {cycleReset && (
                  <span className="rounded-xs border border-neutral-400 px-1.5 py-0.5 text-[9px] font-bold text-neutral-600">
                    NEW CYCLE
                  </span>
                )}
              </div>
            </div>

            {/* MULTI-MODAL SINGAPORE TRAVEL BREAKDOWN (WALK · BUS/MRT · TAXI/GRAB) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-receipt text-[10px] font-bold text-neutral-600">
                <span>HOW TO GET THERE (TAP FOR DIRECTIONS)</span>
                <span>{formatMeters(travel.straightMeters)} STRAIGHT</span>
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
                    Cab · {travel.taxiFareRange}
                  </span>
                </a>
              </div>
            </div>

            {/* EMBEDDED GOOGLE MAP PINNING THE EXACT STORE & ADDRESS */}
            <div className="overflow-hidden rounded border border-neutral-400 bg-neutral-200">
              <div className="flex items-center justify-between border-b border-neutral-300 bg-neutral-100 px-2.5 py-1 font-receipt text-[10px] text-neutral-700">
                <span className="font-bold">EXACT BUILDING MAP</span>
                <span>
                  {receipt.lat.toFixed(5)}, {receipt.lng.toFixed(5)}
                </span>
              </div>
              <iframe
                title={`Google Map of ${receipt.name}`}
                src={embedMapUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-36 sm:h-40 w-full border-0"
                allowFullScreen
              />
            </div>

            {/* RECEIPT BARCODE & TEAR-OFF ACTION BUTTONS */}
            <div className="pt-1 space-y-2.5 border-t border-dashed border-neutral-400">
              {/* Crisp Thermal SVG Barcode */}
              <div className="flex flex-col items-center pt-1">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 26"
                  className="h-6 w-48 fill-neutral-900 opacity-85"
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
                      height={26}
                    />
                  ))}
                </svg>
                <span className="mt-0.5 font-receipt text-[9px] tracking-[0.25em] text-neutral-500">
                  {receipt.postal ? `SG-${receipt.postal}` : receipt.id.toUpperCase()}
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
                Open Directions in Google Maps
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
                      Receipt Copied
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
                  Roll Next Capsule
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Serrated Paper Edge */}
          <div className="receipt-zigzag-bottom shrink-0" />
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
