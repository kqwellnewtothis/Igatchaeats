"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Clock,
  ExternalLink,
  Footprints,
  MapPin,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { formatDistanceMeters, RARITY_CONFIG } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type { RolledPlace, UserLocation } from "@/lib/types";

interface RevealModalProps {
  place: RolledPlace | null;
  userLocation: UserLocation | null;
  demoMode: boolean;
  cycleReset?: boolean;
  onSpinAgain: () => void;
}

export function RevealModal({
  place,
  userLocation,
  demoMode,
  cycleReset,
  onSpinAgain,
}: RevealModalProps) {
  const [imgSrc, setImgSrc] = useState<string>("");
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    if (place) {
      setImgSrc(place.photoUrl);
      setCopiedShare(false);
    }
  }, [place]);

  if (!place || !userLocation) return null;

  const rarityMeta = RARITY_CONFIG[place.rarity];
  const distanceLabel = formatDistanceMeters(place.distanceMeters);

  // Turn-by-turn Google Maps walking directions deep link
  const googleMapsWalkUrl = (() => {
    const params = new URLSearchParams({
      api: "1",
      origin: `${userLocation.lat},${userLocation.lng}`,
      destination: `${place.lat},${place.lng}`,
      travelmode: "walking",
    });
    if (place.googlePlaceId) {
      params.set("destination_place_id", place.googlePlaceId);
    }
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  })();

  // Google Maps Embed API URL (walking route when optional HTTP-referrer-restricted Embed key is set,
  // or clean keyless Google Maps place pin embed out of the box so server GOOGLE_MAPS_API_KEY stays hidden)
  const embedMapUrl = (() => {
    const embedKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim();
    if (embedKey) {
      const dest = place.googlePlaceId
        ? `place_id:${place.googlePlaceId}`
        : `${place.lat},${place.lng}`;
      return `https://www.google.com/maps/embed/v1/directions?key=${encodeURIComponent(
        embedKey
      )}&origin=${userLocation.lat},${userLocation.lng}&destination=${encodeURIComponent(
        dest
      )}&mode=walking`;
    }
    const queryLabel = `${place.lat},${place.lng} (${place.name})`;
    return `https://maps.google.com/maps?hl=en&q=${encodeURIComponent(
      queryLabel
    )}&z=16&output=embed`;
  })();

  const handleShareRoll = async () => {
    soundEngine.playUiTap();
    const shareText = `🎰 Igatchaeats BLK 888 rolled: ${place.name} (${place.priceSymbol} · ★ ${place.rating.toFixed(
      1
    )})\n🚶 ${place.walkMinutes} min walk · ${distanceLabel} away\n🟢 Open Now (${place.closingText})\n📍 ${place.address}\nWalk there: ${googleMapsWalkUrl}`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Igatchaeats · ${place.name}`,
          text: shareText,
          url: googleMapsWalkUrl,
        });
        return;
      } catch {
        // user cancelled or share unsupported — fall back to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2400);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        id="reveal-modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D3535]/50 backdrop-blur-[3px] p-3 sm:p-5"
      >
        <motion.div
          id="reveal-card-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reveal-place-name"
          initial={{ opacity: 0, scale: 0.88, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ type: "spring", stiffness: 340, damping: 26 }}
          className="ink-card-lg relative flex w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-[#FFF9F0] max-h-[92vh]"
        >
          {/* Top Capsule Rarity Header Strip */}
          <div
            className={`flex items-center justify-between gap-2 border-b-[2.5px] border-[#3D3535] px-4 py-2.5 ${rarityMeta.badgeClass}`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="truncate font-display text-xs sm:text-sm font-bold">
                {rarityMeta.label}
              </span>
            </div>

            <button
              id="close-reveal-modal-btn"
              type="button"
              onClick={() => {
                soundEngine.playUiTap();
                onSpinAgain();
              }}
              aria-label="Close reveal card"
              className="ink-pill inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF9F0] text-[#3D3535]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Card Content */}
          <div className="overflow-y-auto p-4 sm:p-5 space-y-3.5">
            {/* Hero Food Photo + Rating & Price Overlay */}
            <div className="relative h-44 sm:h-52 w-full overflow-hidden rounded-2xl border-[2.5px] border-[#3D3535] bg-[#FFF2DF]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imgSrc || place.fallbackPhotoUrl}
                alt={place.name}
                onError={() => {
                  if (imgSrc !== place.fallbackPhotoUrl) {
                    setImgSrc(place.fallbackPhotoUrl);
                  }
                }}
                className="h-full w-full object-cover"
              />

              {/* Rating & Price Floating Pills */}
              <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#3D3535] bg-[#FFF9F0]/95 px-2.5 py-1 text-xs font-bold text-[#3D3535] shadow-[0_2px_0_#3D3535]">
                  <Star className="h-3.5 w-3.5 fill-[#F7C948] text-[#3D3535]" />
                  {place.rating.toFixed(1)}
                  <span className="text-[11px] font-medium text-[#3D3535]/70">
                    ({place.userRatingCount.toLocaleString()})
                  </span>
                </span>

                <span className="rounded-full border-2 border-[#3D3535] bg-[#FFF1A8] px-3 py-1 font-mono-code text-xs font-bold text-[#3D3535] shadow-[0_2px_0_#3D3535]">
                  {place.priceSymbol}
                </span>
              </div>

              {demoMode && (
                <span className="absolute bottom-2 right-2 rounded-lg border border-[#3D3535] bg-[#FFF9F0]/90 px-2 py-0.5 font-mono-code text-[10px] font-bold text-[#3D3535]">
                  Sample SG Spot
                </span>
              )}
            </div>

            {/* Restaurant Title & Category */}
            <div>
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span className="text-xs font-bold uppercase tracking-wide text-[#3D3535]/65">
                  {place.category}
                </span>
                {cycleReset && (
                  <span className="rounded-full border border-[#3D3535]/40 bg-[#FFF2DF] px-2 py-0.5 text-[10px] font-bold text-[#3D3535]/80">
                    Fresh roll cycle
                  </span>
                )}
              </div>
              <h2
                id="reveal-place-name"
                className="font-display text-xl sm:text-2xl font-bold leading-snug text-[#3D3535]"
              >
                {place.name}
              </h2>
              {place.summary && (
                <p className="mt-1 text-xs sm:text-sm text-[#3D3535]/80 leading-relaxed">
                  {place.summary}
                </p>
              )}
            </div>

            {/* Live Status ("Open Now" + Closing Time) & Estimated Walking Time */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#3D3535] bg-[#C8F2E0] px-3 py-1.5 text-xs font-bold text-[#3D3535] shadow-[0_2px_0_#3D3535]">
                <span className="h-2 w-2 rounded-full bg-[#1C8C58]" />
                <span>Open Now</span>
                <span className="text-[#3D3535]/75 font-semibold">
                  · {place.closingText}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#3D3535] bg-[#CDE7FF] px-3 py-1.5 text-xs font-bold text-[#3D3535] shadow-[0_2px_0_#3D3535]">
                <Footprints className="h-3.5 w-3.5" />
                <span>
                  🚶 {place.walkMinutes} min walk · {distanceLabel} away
                </span>
              </div>
            </div>

            {/* Tags + Address */}
            <div className="rounded-2xl border-2 border-[#3D3535]/25 bg-[#FFFDF9] px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-start gap-2 text-xs text-[#3D3535]/85">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3D3535]" />
                <span className="font-medium leading-snug">{place.address}</span>
              </div>
              {place.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {place.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#3D3535]/40 bg-[#FFF2DF] px-2 py-0.5 text-[10px] font-bold text-[#3D3535]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Embedded Google Map */}
            <div className="overflow-hidden rounded-2xl border-[2.5px] border-[#3D3535] bg-[#EFE5D8]">
              <div className="flex items-center justify-between border-b-2 border-[#3D3535] bg-[#FFF2DF] px-3 py-1.5 text-[11px] font-bold text-[#3D3535]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  From {userLocation.label}
                </span>
                <span className="font-mono-code text-[10px] text-[#3D3535]/70">
                  {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                </span>
              </div>
              <iframe
                title={`Google Map showing ${place.name}`}
                src={embedMapUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-44 sm:h-48 w-full border-0"
                allowFullScreen
              />
            </div>

            {/* Action Buttons: Walk There (Google Maps) · Share Roll · Spin Again */}
            <div className="space-y-2 pt-1">
              <a
                id="walk-there-gmaps-btn"
                href={googleMapsWalkUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => soundEngine.playUiTap()}
                className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C8F2E0] px-4 py-3.5 font-display text-base font-bold text-[#3D3535]"
              >
                <Footprints className="h-4 w-4" />
                Walk There (Google Maps)
                <ExternalLink className="h-4 w-4" />
              </a>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  id="share-roll-btn"
                  type="button"
                  onClick={handleShareRoll}
                  className="ink-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#FFF1A8] px-3 py-2.5 font-display text-sm font-bold text-[#3D3535]"
                >
                  {copiedShare ? (
                    <>
                      <Check className="h-4 w-4" />
                      Copied Roll!
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4" />
                      Share Roll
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
                  className="ink-btn flex items-center justify-center gap-1.5 rounded-2xl bg-[#FFD6BA] px-3 py-2.5 font-display text-sm font-bold text-[#3D3535]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Spin Again
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
