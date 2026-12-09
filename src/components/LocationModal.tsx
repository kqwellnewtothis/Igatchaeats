"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  TrainFront,
  X,
} from "lucide-react";
import { requestSingaporeGeocode } from "@/lib/clientApi";
import { isWithinSingapore, POPULAR_MRT_STATIONS } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type { MrtStation, UserLocation } from "@/lib/types";

interface LocationModalProps {
  isOpen: boolean;
  currentLocation: UserLocation | null;
  onSelectLocation: (loc: UserLocation, demoDetected?: boolean) => void;
  onClose?: () => void;
}

type RegionFilter = "All" | MrtStation["region"];

export function LocationModal({
  isOpen,
  currentLocation,
  onSelectLocation,
  onClose,
}: LocationModalProps) {
  const [mode, setMode] = useState<"consent" | "manual">(
    currentLocation ? "manual" : "consent"
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [postalQuery, setPostalQuery] = useState("");
  const [postalLoading, setPostalLoading] = useState(false);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>("All");
  const [notice, setNotice] = useState<string | null>(null);

  const handleAllowLocation = () => {
    soundEngine.playUiTap();
    setNotice(null);

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setNotice(
        "Browser GPS isn't available on this device — pick any Singapore MRT station or 6-digit postal code below!"
      );
      setMode("manual");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const { latitude, longitude } = pos.coords;

        if (!isWithinSingapore(latitude, longitude)) {
          setNotice(
            "Looks like your GPS is currently outside Singapore! Pick any Singapore MRT station or postal code below to spin the SG gacha."
          );
          setMode("manual");
          return;
        }

        onSelectLocation({
          lat: Number(latitude.toFixed(5)),
          lng: Number(longitude.toFixed(5)),
          label: "Current Location (SG)",
          source: "gps",
        });
      },
      (err) => {
        setGpsLoading(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "No worries! GPS was declined — pick an MRT station or type a 6-digit Singapore postal code below."
            : "Couldn't lock onto GPS indoors — choose your nearest MRT station or postal code instead!";
        setNotice(msg);
        setMode("manual");
      },
      {
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: 60000,
      }
    );
  };

  const handlePickMrt = (station: MrtStation) => {
    soundEngine.playUiTap();
    setNotice(null);
    onSelectLocation({
      lat: station.lat,
      lng: station.lng,
      label: `${station.name} MRT`,
      source: "mrt",
    });
  };

  const handlePostalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postalQuery.trim()) return;
    soundEngine.playUiTap();
    setNotice(null);
    setPostalLoading(true);

    try {
      const resolved = await requestSingaporeGeocode(postalQuery);
      onSelectLocation(
        {
          lat: resolved.lat,
          lng: resolved.lng,
          label: resolved.label,
          source: "postal",
        },
        resolved.demoMode
      );
      setPostalQuery("");
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Couldn't find that SG postal code. Try e.g. 069184 or pick an MRT station!"
      );
    } finally {
      setPostalLoading(false);
    }
  };

  const filteredStations =
    regionFilter === "All"
      ? POPULAR_MRT_STATIONS
      : POPULAR_MRT_STATIONS.filter((s) => s.region === regionFilter);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="location-consent-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D3535]/45 backdrop-blur-[3px] p-3.5 sm:p-6"
        >
          <motion.div
            id="location-consent-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-modal-title"
            initial={{ opacity: 0, scale: 0.93, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="ink-card-lg relative w-full max-w-lg rounded-3xl bg-[#FFF9F0] overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Pastel Top Banner */}
            <div className="flex items-center justify-between gap-2 border-b-[2.5px] border-[#3D3535] bg-[#CDE7FF] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#3D3535] bg-[#FFF1A8] shadow-[0_2px_0_#3D3535]">
                  <Compass className="h-4 w-4 text-[#3D3535]" />
                </span>
                <div>
                  <p className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#3D3535]/75">
                    BLK 888 · PRIVACY-FIRST MAKAN FINDER
                  </p>
                  <h2
                    id="location-modal-title"
                    className="font-display text-lg font-bold leading-tight text-[#3D3535]"
                  >
                    {mode === "consent"
                      ? "Where in Singapore are we rolling?"
                      : "Pick SG MRT or Postal Code"}
                  </h2>
                </div>
              </div>

              {currentLocation && onClose && (
                <button
                  id="close-location-modal-btn"
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTap();
                    onClose();
                  }}
                  aria-label="Close location picker"
                  className="ink-pill inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF9F0] text-[#3D3535]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Modal Scrollable Body */}
            <div className="overflow-y-auto p-5 space-y-4">
              {notice && (
                <div className="rounded-2xl border-2 border-[#3D3535] bg-[#FFF1A8] px-3.5 py-2.5 text-xs font-medium text-[#3D3535] leading-relaxed">
                  {notice}
                </div>
              )}

              {mode === "consent" ? (
                <>
                  {/* Transparent Privacy Promise Card */}
                  <div className="rounded-2xl border-2 border-[#3D3535] bg-[#FFFDF9] p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#3D3535] bg-[#C8F2E0]">
                        <MapPin className="h-4 w-4 text-[#3D3535]" />
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#3D3535]">
                          Why Igatchaeats asks for location
                        </h3>
                        <p className="mt-0.5 text-xs sm:text-sm text-[#3D3535]/85 leading-relaxed">
                          We check what&apos;s genuinely{" "}
                          <strong className="font-semibold text-[#3D3535]">
                            open right now within walking distance
                          </strong>{" "}
                          of you so every gacha capsule is a real meal you can
                          stroll to!
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 border-t border-[#3D3535]/15 pt-3">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#3D3535] bg-[#FFD6BA]">
                        <ShieldCheck className="h-4 w-4 text-[#3D3535]" />
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#3D3535]">
                          Zero tracking · Never stored
                        </h3>
                        <p className="mt-0.5 text-xs sm:text-sm text-[#3D3535]/85 leading-relaxed">
                          We never trigger GPS without asking. Your coordinates
                          are used{" "}
                          <strong className="font-semibold text-[#3D3535]">
                            only for the live search
                          </strong>{" "}
                          and are{" "}
                          <strong className="font-semibold underline decoration-[#FFD6BA] decoration-2">
                            never saved or logged on any server
                          </strong>
                          .
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Primary Consent Buttons */}
                  <div className="flex flex-col gap-2.5 pt-1">
                    <button
                      id="allow-location-btn"
                      type="button"
                      disabled={gpsLoading}
                      onClick={handleAllowLocation}
                      className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C8F2E0] px-4 py-3.5 font-display text-base font-bold text-[#3D3535] disabled:opacity-65"
                    >
                      {gpsLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Finding your SG block...
                        </>
                      ) : (
                        <>
                          <Navigation className="h-4 w-4 fill-[#3D3535]" />
                          Allow Location
                        </>
                      )}
                    </button>

                    <button
                      id="use-mrt-postal-btn"
                      type="button"
                      onClick={() => {
                        soundEngine.playUiTap();
                        setMode("manual");
                      }}
                      className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FFD6BA] px-4 py-3 font-display text-sm sm:text-base font-bold text-[#3D3535]"
                    >
                      <TrainFront className="h-4 w-4" />
                      Use MRT Station / Postal Code Instead
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* 6-Digit Singapore Postal Code / Neighborhood Search */}
                  <form onSubmit={handlePostalSubmit} className="space-y-1.5">
                    <label
                      htmlFor="sg-postal-input"
                      className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#3D3535]/80"
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      6-Digit SG Postal Code or Neighborhood
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3D3535]/55" />
                        <input
                          id="sg-postal-input"
                          type="text"
                          value={postalQuery}
                          onChange={(e) => setPostalQuery(e.target.value)}
                          placeholder="e.g. 069184, 160056, Katong, Geylang..."
                          className="w-full rounded-xl border-2 border-[#3D3535] bg-white pl-9 pr-3 py-2.5 text-sm font-medium text-[#3D3535] placeholder:text-[#3D3535]/45 focus:outline-none focus:ring-2 focus:ring-[#CDE7FF]"
                        />
                      </div>
                      <button
                        id="submit-postal-btn"
                        type="submit"
                        disabled={postalLoading || !postalQuery.trim()}
                        className="ink-pill shrink-0 rounded-xl bg-[#FFF1A8] px-4 py-2.5 font-display text-sm font-bold text-[#3D3535] disabled:opacity-50"
                      >
                        {postalLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Go"
                        )}
                      </button>
                    </div>
                  </form>

                  {/* Popular Singapore MRT Stations Picker */}
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#3D3535]/80">
                        <TrainFront className="h-3.5 w-3.5" />
                        Popular Singapore MRT Stations
                      </span>
                      <button
                        id="switch-to-gps-btn"
                        type="button"
                        onClick={handleAllowLocation}
                        disabled={gpsLoading}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#3D3535] underline decoration-[#C8F2E0] decoration-2 hover:opacity-80"
                      >
                        <Navigation className="h-3 w-3" />
                        {gpsLoading ? "Locating..." : "Use Live GPS"}
                      </button>
                    </div>

                    {/* Region Filter Tabs */}
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          "All",
                          "Central",
                          "East",
                          "North-East",
                          "North",
                          "West",
                        ] as RegionFilter[]
                      ).map((region) => {
                        const active = regionFilter === region;
                        return (
                          <button
                            key={region}
                            type="button"
                            onClick={() => {
                              soundEngine.playUiTap();
                              setRegionFilter(region);
                            }}
                            className={`rounded-full border-[1.8px] border-[#3D3535] px-2.5 py-1 text-[11px] font-bold transition ${
                              active
                                ? "bg-[#FFD6BA] shadow-[0_2px_0_#3D3535]"
                                : "bg-white/80 hover:bg-[#FFF2DF]"
                            }`}
                          >
                            {region}
                          </button>
                        );
                      })}
                    </div>

                    {/* MRT Station Grid */}
                    <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1 pt-0.5">
                      {filteredStations.map((station) => (
                        <button
                          key={station.id}
                          id={`mrt-station-${station.id}`}
                          type="button"
                          onClick={() => handlePickMrt(station)}
                          className="ink-pill flex items-center justify-between gap-1.5 rounded-xl bg-white px-2.5 py-2 text-left hover:bg-[#FFFDF8]"
                        >
                          <span className="truncate text-xs font-bold text-[#3D3535]">
                            {station.name}
                          </span>
                          <span
                            className="shrink-0 rounded-md border border-[#3D3535] px-1.5 py-0.5 font-mono-code text-[9px] font-bold text-white"
                            style={{ backgroundColor: station.lineColor }}
                          >
                            {station.code.split(" / ")[0]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Back to Privacy Summary Link */}
                  {!currentLocation && (
                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={() => setMode("consent")}
                        className="text-xs font-semibold text-[#3D3535]/70 underline hover:text-[#3D3535]"
                      >
                        ← Back to privacy notice
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
