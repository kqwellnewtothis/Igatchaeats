"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { MapPin, ReceiptText, Volume2, VolumeX } from "lucide-react";
import { FilterBar } from "@/components/FilterBar";
import {
  GachaponMachine,
  type MachinePhase,
} from "@/components/GachaponMachine";
import { LocationModal } from "@/components/LocationModal";
import { RevealModal } from "@/components/RevealModal";
import { VoidDeckScene } from "@/components/VoidDeckScene";
import {
  executeGachaRoll,
  loadSingaporeEateries,
} from "@/lib/sgDatasetClient";
import { filterSingaporeEateries } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type {
  CapsuleColor,
  CompactEateryRecord,
  GachaFilters,
  RolledEateryReceipt,
  UserLocation,
} from "@/lib/types";

const RECENT_IDS_STORAGE_KEY = "igatchaeats_v2_recent_ids";
const MAX_RECENT_MEMORY = 45;

export default function IgatchaeatsHomePage() {
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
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

  const [coins, setCoins] = useState<number>(3);
  const [phase, setPhase] = useState<MachinePhase>("idle");
  const [droppedColor, setDroppedColor] = useState<CapsuleColor>("emerald");
  const [pendingRoll, setPendingRoll] = useState<{
    receipt: RolledEateryReceipt;
    totalMatchingInRadius: number;
    cycleReset?: boolean;
  } | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<{
    receipt: RolledEateryReceipt;
    totalMatchingInRadius: number;
    cycleReset?: boolean;
  } | null>(null);
  const [recentReceipts, setRecentReceipts] = useState<RolledEateryReceipt[]>(
    []
  );
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Hydrate sound preference, session memory & preload 16,720-eatery dataset (never auto-trigger GPS)
  useEffect(() => {
    setIsMuted(soundEngine.isMuted());

    try {
      const saved = window.localStorage.getItem(RECENT_IDS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRecentIds(parsed.filter((x): x is string => typeof x === "string"));
        }
      }
    } catch {
      // ignore storage restriction
    }

    loadSingaporeEateries()
      .then(setEateriesDataset)
      .catch(() => {});
  }, []);

  // Compute live exact count of matching Singapore eateries within chosen transport radius
  const matchingCount = useMemo(() => {
    if (!userLocation || !eateriesDataset) return null;
    return filterSingaporeEateries({
      eateries: eateriesDataset,
      lat: userLocation.lat,
      lng: userLocation.lng,
      filters,
    }).length;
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
        // ignore quota restriction
      }
      return next;
    });
  }, []);

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setIsMuted(nextMuted);
  };

  const handleSelectLocation = (loc: UserLocation) => {
    setUserLocation(loc);
    setLocationModalOpen(false);
    setErrorBanner(null);
  };

  // Step 1: Insert S$1 Coin
  const handleInsertCoin = () => {
    if (!userLocation) {
      setLocationModalOpen(true);
      return;
    }
    if (phase !== "idle" || coins <= 0) return;

    setErrorBanner(null);
    soundEngine.playCoinClink();
    setCoins((c) => Math.max(0, c - 1));
    setPhase("inserting_coin");

    window.setTimeout(() => {
      setPhase("ready_to_crank");
    }, 520);
  };

  const handleRefillCoins = () => {
    soundEngine.playRefillChime();
    setErrorBanner(null);
    setCoins(3);
  };

  // Step 2: Turn 3D Chrome Knob 360°
  const handleTriggerCrank = async () => {
    if (!userLocation) {
      setLocationModalOpen(true);
      return;
    }
    if (phase !== "ready_to_crank") return;

    setErrorBanner(null);
    setPhase("cranking");

    const tickTimers: number[] = [];
    for (let i = 0; i < 7; i++) {
      const id = window.setTimeout(() => {
        soundEngine.playCrankTick(i);
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(10);
          } catch {
            // ignore vibration restriction
          }
        }
      }, i * 140);
      tickTimers.push(id);
    }

    const minSpinDelay = new Promise((resolve) =>
      window.setTimeout(resolve, 1050)
    );

    try {
      const [rollRes] = await Promise.all([
        executeGachaRoll({
          lat: userLocation.lat,
          lng: userLocation.lng,
          filters,
          excludeIds: recentIds,
        }),
        minSpinDelay,
      ]);

      setDroppedColor(rollRes.receipt.capsuleColor);
      setPendingRoll({
        receipt: rollRes.receipt,
        totalMatchingInRadius: rollRes.totalMatchingInRadius,
        cycleReset: rollRes.cycleReset,
      });

      soundEngine.playCapsuleThud();
      setPhase("capsule_dropped");
    } catch (err) {
      tickTimers.forEach((t) => window.clearTimeout(t));
      setCoins((c) => Math.min(3, c + 1));
      setPhase("idle");
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "No matching eateries in this exact radius — coin refunded!"
      );
    }
  };

  // Step 3: Crack Open Capsule & Print Makan Receipt
  const handleCrackCapsule = () => {
    if (phase !== "capsule_dropped" || !pendingRoll) return;

    soundEngine.playReceiptPrint();
    setPhase("cracking");
    rememberPlaceId(pendingRoll.receipt.id);

    window.setTimeout(() => {
      setActiveReceipt(pendingRoll);
      setRecentReceipts((prev) =>
        [
          pendingRoll.receipt,
          ...prev.filter((r) => r.id !== pendingRoll.receipt.id),
        ].slice(0, 5)
      );
      setPendingRoll(null);
      setPhase("idle");
    }, 420);
  };

  return (
    <div className="relative min-h-dvh flex flex-col justify-between">
      {/* Photorealistic 3D Singapore HDB Downstairs Void Deck Environment */}
      <VoidDeckScene />

      {/* =================================================================== */}
      {/* TOP HARDWARE HUD: BLOCK SIGN · EXACT LOCATION PIN · AUDIO TOGGLE    */}
      {/* =================================================================== */}
      <header className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center gap-1.5 px-3 pt-3 sm:pt-4">
        <div className="hud-panel flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2">
          {/* Block Plate & Brand */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 rounded-md bg-[#13A453] px-1.5 sm:px-2 py-0.5 font-receipt text-[10px] sm:text-[11px] font-bold tracking-wider text-white shadow-xs">
              SG · 888
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-white leading-none truncate">
                Igatchaeats
              </h1>
              <p className="hidden sm:block mt-0.5 font-receipt text-[9px] text-neutral-400 truncate">
                16,720 VERIFIED SG EATERIES · ONEMAP EXACT
              </p>
            </div>
          </div>

          {/* Right Controls: Pinned Location + Mute */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="open-location-picker-btn"
              type="button"
              onClick={() => {
                soundEngine.playUiTap();
                setLocationModalOpen(true);
              }}
              title={
                userLocation?.sublabel ||
                "Pin exact Singapore postal code, MRT station, or GPS"
              }
              className="inline-flex max-w-[148px] sm:max-w-[240px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/16 transition cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">
                {userLocation ? userLocation.label : "Pin SG Location"}
              </span>
            </button>

            <button
              id="toggle-sound-mute-btn"
              type="button"
              onClick={handleToggleMute}
              aria-label={
                isMuted ? "Unmute sound effects" : "Mute sound effects"
              }
              title={isMuted ? "Unmute machine audio" : "Mute machine audio"}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
                isMuted
                  ? "border-white/10 bg-black/30 text-neutral-500"
                  : "border-amber-400/40 bg-amber-400/15 text-amber-300"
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
      </header>

      {/* =================================================================== */}
      {/* MAIN VOID DECK STAGE: FILTER CONSOLE + 3D BOXY GACHAPON MACHINE     */}
      {/* =================================================================== */}
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-2.5 px-3 py-2">
        <FilterBar
          filters={filters}
          matchingCount={matchingCount}
          disabled={phase !== "idle" && phase !== "ready_to_crank"}
          onChange={(next) => {
            setErrorBanner(null);
            setFilters(next);
          }}
        />

        <GachaponMachine
          phase={phase}
          coins={coins}
          droppedColor={droppedColor}
          matchingCount={matchingCount}
          transportMode={filters.transportMode}
          errorBanner={errorBanner}
          onInsertCoin={handleInsertCoin}
          onRefillCoins={handleRefillCoins}
          onTriggerCrank={handleTriggerCrank}
          onCrackCapsule={handleCrackCapsule}
        />

        {/* Recent Pulled Receipts Strip */}
        {recentReceipts.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 max-w-md">
            <span className="inline-flex items-center gap-1 font-receipt text-[10px] font-semibold text-neutral-300 mr-0.5">
              <ReceiptText className="h-3 w-3 text-amber-300" />
              RECEIPTS:
            </span>
            {recentReceipts.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiTap();
                  setActiveReceipt({
                    receipt: rec,
                    totalMatchingInRadius: matchingCount ?? 1,
                  });
                }}
                className="rounded-md border border-white/15 bg-[#FAF8F2]/92 px-2 py-0.5 font-receipt text-[10px] font-bold text-neutral-900 hover:bg-white transition truncate max-w-[155px] cursor-pointer shadow-xs"
              >
                {rec.cleanStoreName}
              </button>
            ))}
          </div>
        )}
      </main>

      {/* =================================================================== */}
      {/* FOOTER                                                              */}
      {/* =================================================================== */}
      <footer className="relative z-10 mx-auto w-full max-w-2xl px-4 pb-2.5 pt-0.5 text-center font-receipt text-[10px] text-neutral-300/75">
        HDB Void Deck Makan Gachapon · OneMap Postal Verified · Zero Location
        Storage
      </footer>

      {/* Exact Singapore Postal / MRT / GPS Location Modal */}
      <LocationModal
        isOpen={locationModalOpen}
        currentLocation={userLocation}
        onSelectLocation={handleSelectLocation}
        onClose={userLocation ? () => setLocationModalOpen(false) : undefined}
      />

      {/* Unrolling Singapore Thermal Makan Receipt Modal */}
      <RevealModal
        receipt={activeReceipt?.receipt ?? null}
        userLocation={userLocation}
        selectedTransportMode={filters.transportMode}
        totalMatchingInRadius={activeReceipt?.totalMatchingInRadius}
        cycleReset={activeReceipt?.cycleReset}
        onSpinAgain={() => setActiveReceipt(null)}
      />
    </div>
  );
}
