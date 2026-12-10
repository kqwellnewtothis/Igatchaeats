"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  TrainFront,
  X,
} from "lucide-react";
import {
  loadSingaporeStations,
  resolveExactSingaporeLocation,
} from "@/lib/sgDatasetClient";
import { calculateStraightMeters, isWithinSingapore } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type { StationRecord, UserLocation } from "@/lib/types";

interface LocationModalProps {
  isOpen: boolean;
  currentLocation: UserLocation | null;
  onSelectLocation: (loc: UserLocation) => void;
  onClose?: () => void;
}

const FEATURED_STATION_NAMES = [
  "Maxwell",
  "Bugis",
  "Orchard",
  "Chinatown",
  "Tanjong Pagar",
  "Tiong Bahru",
  "Toa Payoh",
  "Bishan",
  "Ang Mo Kio",
  "Serangoon",
  "Hougang",
  "Punggol",
  "Bedok",
  "Tampines",
  "Paya Lebar",
  "Jurong East",
  "Clementi",
  "Holland Village",
  "Woodlands",
  "Yishun",
];

export function LocationModal({
  isOpen,
  currentLocation,
  onSelectLocation,
  onClose,
}: LocationModalProps) {
  const [mode, setMode] = useState<"consent" | "manual">(
    currentLocation ? "manual" : "consent"
  );
  const [stations, setStations] = useState<StationRecord[]>([]);
  const [stationFilter, setStationFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadSingaporeStations()
        .then(setStations)
        .catch(() => {});
    }
  }, [isOpen]);

  const displayedStations = useMemo(() => {
    if (!stations.length) return [];
    const q = stationFilter.trim().toLowerCase();
    if (q) {
      return stations
        .filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.road.toLowerCase().includes(q) ||
            s.postal.includes(q)
        )
        .slice(0, 40);
    }
    // Show featured major town hubs first, followed by remaining alphabetical stations
    const featuredSet = new Set(
      FEATURED_STATION_NAMES.map((n) => n.toLowerCase())
    );
    const featured = stations.filter((s) =>
      featuredSet.has(s.shortName.toLowerCase())
    );
    const rest = stations.filter(
      (s) => !featuredSet.has(s.shortName.toLowerCase())
    );
    return [...featured, ...rest];
  }, [stations, stationFilter]);

  const handleAllowGps = () => {
    soundEngine.playUiTap();
    setNotice(null);

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setNotice(
        "Browser GPS is unavailable on this device — enter your 6-digit Singapore postal code or pick an MRT/LRT station below."
      );
      setMode("manual");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGpsLoading(false);
        const { latitude, longitude } = pos.coords;

        if (!isWithinSingapore(latitude, longitude)) {
          setNotice(
            "Your current GPS coordinates are outside Singapore. Enter any 6-digit SG postal code or pick an MRT/LRT station below!"
          );
          setMode("manual");
          return;
        }

        // Find nearest official MRT/LRT station to show an informative sublabel alongside exact GPS
        let sublabel = `${latitude.toFixed(5)}°N, ${longitude.toFixed(5)}°E`;
        let label = "Live GPS Location";
        try {
          const allStations = await loadSingaporeStations();
          let best: { s: StationRecord; d: number } | null = null;
          for (const s of allStations) {
            const d = calculateStraightMeters(latitude, longitude, s.lat, s.lng);
            if (!best || d < best.d) best = { s, d };
          }
          if (best && best.d <= 2200) {
            label = `Near ${best.s.shortName}`;
            sublabel = `${best.d}m from ${best.s.name} (${latitude.toFixed(
              4
            )}, ${longitude.toFixed(4)})`;
          }
        } catch {
          // keep raw coordinate label
        }

        onSelectLocation({
          lat: Number(latitude.toFixed(6)),
          lng: Number(longitude.toFixed(6)),
          label,
          sublabel,
          source: "gps",
        });
      },
      (err) => {
        setGpsLoading(false);
        setNotice(
          err.code === err.PERMISSION_DENIED
            ? "Location access was declined — enter your exact 6-digit Singapore postal code or choose an MRT/LRT station below."
            : "Couldn't get a clean indoor GPS lock — use your 6-digit Singapore postal code for exact building accuracy!"
        );
        setMode("manual");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    soundEngine.playUiTap();
    setNotice(null);
    setSearchLoading(true);

    try {
      const resolved = await resolveExactSingaporeLocation(searchQuery);
      onSelectLocation({
        lat: resolved.lat,
        lng: resolved.lng,
        label: resolved.label,
        sublabel: resolved.sublabel,
        postal: resolved.postal,
        source: "postal",
      });
      setSearchQuery("");
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Couldn't resolve that Singapore postal code or building."
      );
    } finally {
      setSearchLoading(false);
    }
  };

  const handlePickStation = (station: StationRecord) => {
    soundEngine.playUiTap();
    setNotice(null);
    onSelectLocation({
      lat: station.lat,
      lng: station.lng,
      label: station.name,
      sublabel: [
        station.road,
        station.postal ? `Singapore ${station.postal}` : "",
      ]
        .filter(Boolean)
        .join(", "),
      postal: station.postal || undefined,
      source: "mrt",
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="location-consent-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3.5 sm:p-6"
        >
          <motion.div
            id="location-consent-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-modal-title"
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2 }}
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#1B1917] text-[#F5F2EB] shadow-2xl max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#25221E] px-5 py-3.5">
              <div>
                <p className="font-receipt text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
                  ONEMAP SG · 121,360 POSTAL BUILDINGS · 16,720 EATERIES
                </p>
                <h2
                  id="location-modal-title"
                  className="font-display text-lg font-bold text-white"
                >
                  {mode === "consent"
                    ? "Pin Your Exact Singapore Location"
                    : "Enter SG Postal Code, Building, or MRT"}
                </h2>
              </div>

              {currentLocation && onClose && (
                <button
                  id="close-location-modal-btn"
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTap();
                    onClose();
                  }}
                  aria-label="Close location modal"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-neutral-300 hover:bg-white/12 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Body */}
            <div className="overflow-y-auto p-5 space-y-4">
              {notice && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-200 leading-relaxed">
                  {notice}
                </div>
              )}

              {mode === "consent" ? (
                <>
                  <div className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        <MapPin className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">
                          Building-Level Distance Accuracy
                        </h3>
                        <p className="mt-0.5 text-xs text-neutral-300 leading-relaxed">
                          We measure real Singapore walking, bus/MRT, and
                          taxi/Grab distances from your exact block across{" "}
                          <strong className="text-white">
                            16,720 verified Singapore eateries
                          </strong>{" "}
                          so a 1.0 km roll stays strictly within 1.0 km.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 border-t border-white/10 pt-3">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">
                          Privacy-First · Never Stored
                        </h3>
                        <p className="mt-0.5 text-xs text-neutral-300 leading-relaxed">
                          GPS is never triggered automatically. Your coordinates
                          are used only for live distance calculation and are{" "}
                          <strong className="text-white">
                            never logged or saved on any server
                          </strong>
                          .
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 pt-1">
                    <button
                      id="allow-location-btn"
                      type="button"
                      disabled={gpsLoading}
                      onClick={handleAllowGps}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#18B861] to-[#0E8A46] px-4 py-3.5 font-display text-sm sm:text-base font-bold text-white shadow-lg hover:brightness-105 transition cursor-pointer disabled:opacity-60"
                    >
                      {gpsLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Locking onto GPS...
                        </>
                      ) : (
                        <>
                          <Navigation className="h-4 w-4" />
                          Allow Location (Live GPS)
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
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/18 bg-white/8 px-4 py-3 font-display text-sm font-semibold text-white hover:bg-white/14 transition cursor-pointer"
                    >
                      <TrainFront className="h-4 w-4 text-amber-300" />
                      Enter 6-Digit Postal Code / MRT Station
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* Exact 6-Digit Singapore Postal Code / Building Search */}
                  <form onSubmit={handleManualSubmit} className="space-y-1.5">
                    <label
                      htmlFor="sg-postal-input"
                      className="flex items-center gap-1.5 font-receipt text-[11px] font-semibold uppercase tracking-wider text-neutral-300"
                    >
                      <Building2 className="h-3.5 w-3.5 text-amber-300" />
                      Exact 6-Digit SG Postal Code, HDB Blk, or Mall
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                        <input
                          id="sg-postal-input"
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="e.g. 462208, 556083, 069184, NEX, VivoCity..."
                          className="w-full rounded-xl border border-white/15 bg-black/50 pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-emerald-400 focus:outline-none"
                        />
                      </div>
                      <button
                        id="submit-postal-btn"
                        type="submit"
                        disabled={searchLoading || !searchQuery.trim()}
                        className="shrink-0 rounded-xl bg-amber-400 px-4 py-2.5 font-display text-sm font-bold text-neutral-950 hover:bg-amber-300 disabled:opacity-45 cursor-pointer transition"
                      >
                        {searchLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Pin"
                        )}
                      </button>
                    </div>
                  </form>

                  {/* All 158 Official Singapore MRT & LRT Stations */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-receipt text-[11px] font-semibold uppercase tracking-wider text-neutral-300">
                        <TrainFront className="h-3.5 w-3.5 text-emerald-400" />
                        All Singapore MRT &amp; LRT Stations ({stations.length || 158})
                      </span>
                      <button
                        id="switch-to-gps-btn"
                        type="button"
                        onClick={handleAllowGps}
                        disabled={gpsLoading}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                      >
                        <Navigation className="h-3 w-3" />
                        {gpsLoading ? "Locating..." : "Use Live GPS"}
                      </button>
                    </div>

                    {/* Instant Station Filter */}
                    <input
                      id="filter-mrt-input"
                      type="text"
                      value={stationFilter}
                      onChange={(e) => setStationFilter(e.target.value)}
                      placeholder="Filter station (e.g. Hougang, Kovan, Boon Lay, Lentor...)"
                      className="w-full rounded-lg border border-white/12 bg-black/35 px-3 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-emerald-400/60 focus:outline-none"
                    />

                    <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                      {displayedStations.map((st) => (
                        <button
                          key={st.id}
                          id={`mrt-station-${st.id}`}
                          type="button"
                          onClick={() => handlePickStation(st)}
                          className="flex items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-left hover:border-emerald-400/50 hover:bg-white/10 transition cursor-pointer"
                        >
                          <span className="truncate text-xs font-semibold text-white">
                            {st.shortName}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 font-receipt text-[9px] font-bold ${
                              st.type === "MRT"
                                ? "bg-emerald-600/80 text-white"
                                : "bg-neutral-700 text-neutral-200"
                            }`}
                          >
                            {st.type}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
