"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  MapPin,
  ReceiptText,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { FilterBar } from "@/components/FilterBar";
import { LocationModal } from "@/components/LocationModal";
import { RevealModal } from "@/components/RevealModal";
import {
  ThreeGachaponMachine,
  type GachaAnimStage,
} from "@/components/ThreeGachaponMachine";
import { VoidDeckScene } from "@/components/VoidDeckScene";
import {
  executeGachaRoll,
  loadSingaporeEateries,
} from "@/lib/sgDatasetClient";
import {
  filterSingaporeEateries,
  TRANSPORT_MODE_SPEC,
} from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type {
  CapsuleColor,
  CompactEateryRecord,
  GachaFilters,
  GachaRollResponse,
  RolledEateryReceipt,
  TransportMode,
  UserLocation,
} from "@/lib/types";

const RECENT_IDS_STORAGE_KEY = "igatchaeats_v3_recent_ids";
const SAVED_POSTAL_STORAGE_KEY = "igatchaeats_v3_postal_loc";
const MAX_RECENT_MEMORY = 45;
const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

/** Idle data-source mode: unknown until /api/status resolves. In static export
 *  there are no API routes, so we are always offline. */
type LiveDataMode = "unknown" | "live" | "offline";

export default function IgatchaeatsHomePage() {
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [postalModalOpen, setPostalModalOpen] = useState<boolean>(true);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [jarOpen, setJarOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  // Local-only mode flag toggled from the void-deck chess table. The current
  // filters/state have no 1-Capsule vs 2-Choice Face-Off field, so this is a
  // clearly-scoped local flag (no backend); see FEAT-004 findings.
  const [faceOffMode, setFaceOffMode] = useState<boolean>(false);
  const [eateriesDataset, setEateriesDataset] = useState<
    CompactEateryRecord[] | null
  >(null);

  const [filters, setFilters] = useState<GachaFilters>({
    transportMode: "walk_1km",
    budget: "any",
    setting: "any",
    halal: false,
    vegetarian: false,
    supper: false,
    openNowOnly: true,
  });

  const [stage, setStage] = useState<GachaAnimStage>("idle");
  const [droppedColor, setDroppedColor] = useState<CapsuleColor>("emerald");
  const [resultReady, setResultReady] = useState<boolean>(false);
  const pendingResultRef = useRef<GachaRollResponse | null>(null);
  const rollPromiseRef = useRef<Promise<GachaRollResponse> | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<GachaRollResponse | null>(
    null
  );
  const [recentReceipts, setRecentReceipts] = useState<RolledEateryReceipt[]>(
    []
  );
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  // Idle live/offline diagnostic. Static export has no API routes, so it is
  // always offline; otherwise /api/status reports demoMode (no key => offline).
  const [liveDataMode, setLiveDataMode] = useState<LiveDataMode>(
    IS_STATIC_EXPORT ? "offline" : "unknown"
  );

  // Hydrate saved postal code, mute setting, session memory, and preload 16,720 eateries
  useEffect(() => {
    let cancelled = false;

    // Read client-only state (WebAudio mute + localStorage) once on mount, then
    // apply it in a microtask so the effect body never calls setState
    // synchronously (react-hooks/set-state-in-effect). Keeping the reads in a
    // post-mount effect (rather than a lazy initializer) preserves the original
    // hydration timing and avoids SSR hydration mismatches.
    const muted = soundEngine.isMuted();

    let savedLocation: UserLocation | null = null;
    let savedRecentIds: string[] | null = null;
    try {
      const savedLoc = window.localStorage.getItem(SAVED_POSTAL_STORAGE_KEY);
      if (savedLoc) {
        const parsedLoc = JSON.parse(savedLoc) as UserLocation;
        if (parsedLoc?.postal && parsedLoc?.lat && parsedLoc?.lng) {
          savedLocation = parsedLoc;
        }
      }

      const savedIds = window.localStorage.getItem(RECENT_IDS_STORAGE_KEY);
      if (savedIds) {
        const parsed = JSON.parse(savedIds);
        if (Array.isArray(parsed)) {
          savedRecentIds = parsed.filter(
            (x): x is string => typeof x === "string"
          );
        }
      }
    } catch {
      // ignore storage restriction
    }

    queueMicrotask(() => {
      if (cancelled) return;
      setIsMuted(muted);
      if (savedLocation) {
        setUserLocation(savedLocation);
        setPostalModalOpen(false);
      }
      if (savedRecentIds) {
        setRecentIds(savedRecentIds);
      }
    });

    loadSingaporeEateries()
      .then(setEateriesDataset)
      .catch(() => {});

    // Resolve the idle live/offline diagnostic from /api/status. Skipped under
    // static export (no API routes) where we stay offline, and any failure also
    // falls back to offline so we never imply live data when it isn't.
    if (!IS_STATIC_EXPORT) {
      fetch("/api/status")
        .then((res) =>
          res.ok &&
          (res.headers.get("content-type") || "").includes("application/json")
            ? (res.json() as Promise<{ demoMode?: boolean }>)
            : Promise.reject(new Error("status unavailable"))
        )
        .then((data) => {
          if (cancelled) return;
          setLiveDataMode(data.demoMode ? "offline" : "live");
        })
        .catch(() => {
          if (!cancelled) setLiveDataMode("offline");
        });
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Real-time filter & brand-proximity deduplication stats
  const filterStats = useMemo(() => {
    if (!userLocation || !eateriesDataset) {
      return { matchingCount: null, excludedWalkableChainsCount: 0 };
    }
    const res = filterSingaporeEateries({
      eateries: eateriesDataset,
      lat: userLocation.lat,
      lng: userLocation.lng,
      filters,
    });
    return {
      matchingCount: res.matches.length,
      excludedWalkableChainsCount: res.excludedWalkableChainsCount,
    };
  }, [userLocation, eateriesDataset, filters]);

  const rememberPlaceId = useCallback((placeId: string) => {
    setRecentIds((prev) => {
      const next = [placeId, ...prev.filter((id) => id !== placeId)].slice(
        0,
        MAX_RECENT_MEMORY
      );
      try {
        window.localStorage.setItem(
          RECENT_IDS_STORAGE_KEY,
          JSON.stringify(next)
        );
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSelectPostalLocation = (loc: UserLocation) => {
    setUserLocation(loc);
    setPostalModalOpen(false);
    setErrorBanner(null);
    try {
      window.localStorage.setItem(
        SAVED_POSTAL_STORAGE_KEY,
        JSON.stringify(loc)
      );
    } catch {
      // ignore
    }
  };

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setIsMuted(nextMuted);
  };

  // Trigger the Date-Gacha 3D sequence. The /api/gacha roll is fired IMMEDIATELY
  // on knob twist (in parallel with the knob turn + capsule tumble) and its promise
  // is stashed in a ref. The drop choreography proceeds on its own timeline inside
  // the Three.js RAF regardless of whether the roll has resolved: when the capsule
  // lands it either holds in a gentle wobble (roll still pending) or cracks open
  // (roll ready). The reveal is therefore gated on BOTH the drop finishing AND the
  // roll resolving.
  const handlePressDial = () => {
    if (!userLocation) {
      setPostalModalOpen(true);
      return;
    }
    if (stage !== "idle") return;

    setErrorBanner(null);
    pendingResultRef.current = null;
    setResultReady(false);
    setStage("dialing");

    // Fire the roll immediately — do NOT gate it behind the dial-turn delay.
    const rollPromise = executeGachaRoll({
      lat: userLocation.lat,
      lng: userLocation.lng,
      filters,
      excludeIds: recentIds,
    });
    rollPromiseRef.current = rollPromise;

    rollPromise
      .then((rollRes) => {
        // Ignore a resolution from a roll that was already cancelled/reset.
        if (rollPromiseRef.current !== rollPromise) return;
        pendingResultRef.current = rollRes;
        rememberPlaceId(rollRes.receipt.id);
        // Smoothly update the provisional capsule color to the real rolled color.
        // The RAF lerps/sets this via droppedColorRef with no visible pop.
        setDroppedColor(rollRes.receipt.capsuleColor);
        // Signal the RAF that the result is ready; the loop stops wobbling and
        // begins the crack-open once the capsule has finished its drop + bounce.
        setResultReady(true);
      })
      .catch((err) => {
        if (rollPromiseRef.current !== rollPromise) return;
        rollPromiseRef.current = null;
        pendingResultRef.current = null;
        setResultReady(false);
        setStage("idle");
        setErrorBanner(
          err instanceof Error
            ? err.message
            : "No matching eateries in this distance ring — adjust filters at top-left!"
        );
      });

    // When the dial-turn animation completes, transition to the drop REGARDLESS of
    // whether the roll has resolved. The capsule carries a stable provisional color
    // until the real one arrives.
    window.setTimeout(() => {
      // Only advance if we are still mid-sequence (not reset/errored).
      setStage((prev) => (prev === "dialing" ? "dropping" : prev));
    }, 1050);
  };

  // Fired by the machine exactly once when the capsule has finished its drop + bounce
  // AND the roll result is ready: begin the crack-open stage + receipt print cue.
  const handleCapsuleReadyToOpen = useCallback(() => {
    soundEngine.playReceiptPrint();
    setStage((prev) => (prev === "dropping" ? "opening" : prev));
  }, []);

  const handleAnimationReadyToReveal = useCallback(() => {
    const res = pendingResultRef.current;
    if (!res) {
      setStage("idle");
      return;
    }
    setStage("revealed");
    setActiveReceipt(res);
    setRecentReceipts((prev) =>
      [res.receipt, ...prev.filter((r) => r.id !== res.receipt.id)].slice(0, 8)
    );
  }, []);

  const handleCloseReceipt = () => {
    setActiveReceipt(null);
    pendingResultRef.current = null;
    rollPromiseRef.current = null;
    setResultReady(false);
    setStage("idle");
  };

  const quickSetTransport = (mode: TransportMode) => {
    if (stage !== "idle") return;
    soundEngine.playUiTap();
    setErrorBanner(null);
    setFilters((f) => ({ ...f, transportMode: mode }));
  };

  const modeSpec = TRANSPORT_MODE_SPEC[filters.transportMode];

  // The close-up machine only takes over the view while a roll sequence is
  // active. During "idle" the walkable void deck is the primary experience and
  // must stay fully interactive, so the close-up overlay is faded out AND made
  // pointer-events-transparent (the void deck sits beneath at z-0).
  const closeUpActive = stage !== "idle";

  // Honour prefers-reduced-motion for the zoom-in/out overlay transition, the
  // same way the Three.js scenes gate their motion.
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="relative h-dvh w-screen overflow-hidden flex flex-col justify-between">
      {/* Walkable Animal-Crossing-style 3D Singapore HDB Void Deck world.
          Ambient stage behind the HUD; its 'Spin Gachapon' interaction invokes
          the same handlePressDial roll path as the close-up machine. */}
      <VoidDeckScene
        onSpin={handlePressDial}
        onOpenJar={() => setJarOpen(true)}
        faceOffMode={faceOffMode}
        onToggleFaceOff={() => setFaceOffMode((v) => !v)}
        stage={stage}
        receiptOpen={activeReceipt !== null}
      />

      {/* =================================================================== */}
      {/* MINIMALIST FLOATING TOP CHROME (DATE-GACHA STYLE: CLEAN & SPACIOUS) */}
      {/* =================================================================== */}
      <header className="relative z-20 mx-auto flex w-full max-w-3xl flex-col gap-1.5 px-3 pt-3">
        <div className="flex w-full items-center justify-between gap-2">
          {/* Top-Left: Filter Sliders + Active Postal Summary */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              id="open-filters-btn"
              type="button"
              onClick={() => {
                soundEngine.playUiTap();
                setFiltersOpen(true);
              }}
              aria-label="Open distance, spend, and dietary filters"
              className="hud-panel inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-white hover:bg-neutral-900/90 transition cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Filters</span>
              {filterStats.matchingCount !== null && (
                <span
                  id="live-matching-eateries-count"
                  className="rounded bg-emerald-500/25 px-1.5 py-0.5 font-receipt text-[10px] font-bold text-emerald-300"
                >
                  {filterStats.matchingCount}
                </span>
              )}
            </button>

            <button
              id="open-postal-picker-btn"
              type="button"
              onClick={() => {
                soundEngine.playUiTap();
                setPostalModalOpen(true);
              }}
              title="Change 6-digit Singapore postal code"
              className="hud-panel inline-flex max-w-[165px] sm:max-w-[240px] items-center gap-1.5 rounded-xl px-2.5 h-9 text-xs font-semibold text-white hover:bg-neutral-900/90 transition cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate font-receipt text-[11px]">
                {userLocation
                  ? `S${userLocation.postal} · ${userLocation.label}`
                  : "Enter SG Postal"}
              </span>
            </button>
          </div>

          {/* Center Brand */}
          <h1 className="hidden md:block font-display text-base font-bold tracking-tight text-white drop-shadow">
            Igatchaeats
          </h1>

          {/* Top-Right: Live Status + Pulled Receipts Jar + Mute Toggle */}
          <div className="flex items-center gap-1.5 shrink-0">
            {liveDataMode !== "unknown" && (
              <span
                id="live-data-status-pill"
                title={
                  liveDataMode === "live"
                    ? "Rolls are enriched by the live Google Places API (Vercel API key active)."
                    : "Running on the offline Singapore dataset snapshot (no live Google Places API)."
                }
                className={`hud-panel hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 font-receipt text-[10px] font-bold transition ${
                  liveDataMode === "live"
                    ? "text-emerald-300"
                    : "text-neutral-400"
                }`}
              >
                {liveDataMode === "live" ? (
                  <Wifi className="h-3.5 w-3.5" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" />
                )}
                <span>
                  {liveDataMode === "live"
                    ? "Live Google Places"
                    : "Offline SG Snapshot"}
                </span>
              </span>
            )}

            {recentReceipts.length > 0 && (
              <button
                id="open-receipts-jar-btn"
                type="button"
                onClick={() => {
                  soundEngine.playUiTap();
                  setJarOpen((v) => !v);
                }}
                className="hud-panel inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 font-receipt text-[11px] font-bold text-neutral-100 hover:bg-neutral-900/90 transition cursor-pointer"
              >
                <ReceiptText className="h-3.5 w-3.5 text-amber-300" />
                <span>JAR {recentReceipts.length}</span>
              </button>
            )}

            <button
              id="toggle-sound-mute-btn"
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? "Unmute audio" : "Mute audio"}
              className={`hud-panel inline-flex h-9 w-9 items-center justify-center rounded-xl transition cursor-pointer ${
                isMuted ? "text-neutral-500" : "text-amber-300"
              }`}
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Quick 1-Tap Transport Ring Switcher Bar */}
        <div className="mx-auto inline-flex items-center gap-1 rounded-full bg-black/50 p-1 border border-white/12 backdrop-blur-md">
          {(
            [
              ["walk_near", "≤550m Walk"],
              ["walk_1km", "1km Walk"],
              ["bus", "Bus / MRT"],
              ["taxi", "Car / Taxi"],
            ] as const
          ).map(([mode, label]) => {
            const active = filters.transportMode === mode;
            return (
              <button
                key={mode}
                id={`quick-mode-${mode}`}
                type="button"
                onClick={() => quickSetTransport(mode)}
                className={`rounded-full px-2.5 py-1 font-receipt text-[10px] font-bold transition cursor-pointer ${
                  active
                    ? "bg-[#14A353] text-white shadow-xs"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Pulled Receipts Quick History Popover */}
        {jarOpen && recentReceipts.length > 0 && (
          <div className="hud-panel mx-auto mt-1 w-full max-w-sm rounded-xl p-2.5 space-y-1">
            <div className="font-receipt text-[10px] font-bold text-neutral-400 px-1">
              RECENT PULLED RECEIPTS
            </div>
            {recentReceipts.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setJarOpen(false);
                  setActiveReceipt({
                    receipt: r,
                    totalMatchingInRadius: filterStats.matchingCount ?? 1,
                    excludedWalkableChainsCount:
                      filterStats.excludedWalkableChainsCount,
                    source: "sg_full_dataset",
                  });
                  setStage("revealed");
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-white/10 transition cursor-pointer"
              >
                <span className="font-semibold text-white truncate">
                  {r.cleanStoreName}
                </span>
                <span className="shrink-0 font-receipt text-[10px] text-emerald-300 ml-2">
                  ~S${r.pricePax} · {formatShortDist(r.travel.walkMeters)}
                </span>
              </button>
            ))}
          </div>
        )}
      </header>

      {/* =================================================================== */}
      {/* FOCUSED THREE.JS 3D GACHAPON CLOSE-UP (OVERLAY, NOT A PERMANENT    */}
      {/* FULL-SCREEN TRAP).                                                 */}
      {/*                                                                     */}
      {/* The machine component stays MOUNTED at all times so its single     */}
      {/* renderer/RAF (created once in a useEffect) keeps its stage history: */}
      {/* its RAF seeds lastStage from "idle", so the idle->dialing edge      */}
      {/* (coin clink, chamber kick, dial turn) fires correctly when the      */}
      {/* player interacts. We never unmount mid-sequence; instead we fade    */}
      {/* + zoom the overlay in only while a roll is active (stage !== idle), */}
      {/* and during idle it is fully transparent to pointers so the walkable */}
      {/* void deck beneath (fixed inset-0 z-0) stays interactive.            */}
      {/* =================================================================== */}
      <motion.main
        aria-hidden={!closeUpActive}
        className="absolute inset-0 z-10 flex min-h-0 w-full flex-col"
        initial={false}
        animate={
          prefersReducedMotion
            ? { opacity: closeUpActive ? 1 : 0 }
            : {
                opacity: closeUpActive ? 1 : 0,
                scale: closeUpActive ? 1 : 1.06,
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
        }
        style={{
          pointerEvents: closeUpActive ? "auto" : "none",
          transformOrigin: "center 62%",
        }}
      >
        <ThreeGachaponMachine
          stage={stage}
          droppedColor={droppedColor}
          resultReady={resultReady}
          matchingCount={filterStats.matchingCount}
          distanceLabel={modeSpec.shortLabel}
          errorBanner={errorBanner}
          onPressDial={handlePressDial}
          onCapsuleReadyToOpen={handleCapsuleReadyToOpen}
          onAnimationReadyToReveal={handleAnimationReadyToReveal}
        />
      </motion.main>

      {/* Idle error banner over the walkable void deck. When a roll finds no
          matches, handlePressDial resets to "idle" and the close-up fades out;
          the machine's own bottom error prompt goes with it, so we re-surface
          the message here as a small floating hud banner so it is not lost. */}
      <AnimatePresence>
        {errorBanner && !closeUpActive && (
          <motion.div
            id="idle-error-banner"
            role="status"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10 }
            }
            transition={{ duration: prefersReducedMotion ? 0 : 0.28 }}
            className="pointer-events-none absolute inset-x-0 bottom-6 z-30 flex justify-center px-4"
          >
            <span className="hud-panel pointer-events-auto max-w-sm rounded-xl border border-amber-400/45 px-3.5 py-2 text-center text-xs font-medium text-amber-200 shadow-lg">
              {errorBanner}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6-Digit Singapore Postal Code Modal (No GPS button!) */}
      <LocationModal
        isOpen={postalModalOpen}
        currentLocation={userLocation}
        onSelectLocation={handleSelectPostalLocation}
        onClose={userLocation ? () => setPostalModalOpen(false) : undefined}
      />

      {/* Slide-Down Distance, Spend & Dietary Preferences Sheet */}
      <FilterBar
        isOpen={filtersOpen}
        filters={filters}
        matchingCount={filterStats.matchingCount}
        excludedWalkableChainsCount={filterStats.excludedWalkableChainsCount}
        disabled={stage !== "idle"}
        onChange={(next) => {
          setErrorBanner(null);
          setFilters(next);
        }}
        onClose={() => setFiltersOpen(false)}
      />

      {/* Unfolding Google Business Directory Thermal Makan Receipt */}
      <RevealModal
        receipt={activeReceipt?.receipt ?? null}
        userLocation={userLocation}
        selectedTransportMode={filters.transportMode}
        totalMatchingInRadius={activeReceipt?.totalMatchingInRadius}
        cycleReset={activeReceipt?.cycleReset}
        rollSource={activeReceipt?.source}
        onSpinAgain={handleCloseReceipt}
      />
    </div>
  );
}

function formatShortDist(m: number): string {
  return m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`;
}
