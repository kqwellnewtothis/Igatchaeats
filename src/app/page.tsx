"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  History,
  MapPin,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { FilterBar } from "@/components/FilterBar";
import {
  GachaponMachine,
  type MachinePhase,
} from "@/components/GachaponMachine";
import { LocationModal } from "@/components/LocationModal";
import { RevealModal } from "@/components/RevealModal";
import { VoidDeckScene } from "@/components/VoidDeckScene";
import { requestGachaRoll } from "@/lib/clientApi";
import { soundEngine } from "@/lib/sound";
import type {
  CapsuleRarity,
  GachaFilters,
  RolledPlace,
  UserLocation,
} from "@/lib/types";

const RECENT_IDS_STORAGE_KEY = "igatchaeats_recent_place_ids";
const MAX_RECENT_MEMORY = 18;
const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

export default function IgatchaeatsHomePage() {
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locationModalOpen, setLocationModalOpen] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [demoMode, setDemoMode] = useState<boolean>(IS_STATIC_EXPORT);

  const [filters, setFilters] = useState<GachaFilters>({
    distanceMode: "lazy",
    budget: "any",
    halal: false,
    vegetarian: false,
    supper: false,
  });

  const [coins, setCoins] = useState<number>(3);
  const [phase, setPhase] = useState<MachinePhase>("idle");
  const [droppedRarity, setDroppedRarity] = useState<CapsuleRarity>("mint");
  const [pendingPlace, setPendingPlace] = useState<{
    place: RolledPlace;
    cycleReset?: boolean;
  } | null>(null);
  const [revealedPlace, setRevealedPlace] = useState<{
    place: RolledPlace;
    cycleReset?: boolean;
  } | null>(null);
  const [recentPlaces, setRecentPlaces] = useState<RolledPlace[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Hydrate persistent sound mute + no-repeat session memory (NEVER auto-trigger geolocation!)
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
      // ignore localStorage read restrictions
    }

    if (!IS_STATIC_EXPORT) {
      fetch("/api/status")
        .then((res) => (res.ok ? res.json() : { demoMode: true }))
        .then((data: { demoMode?: boolean }) => {
          setDemoMode(Boolean(data.demoMode));
        })
        .catch(() => {
          setDemoMode(true);
        });
    }
  }, []);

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
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setIsMuted(nextMuted);
  };

  const handleSelectLocation = (loc: UserLocation, demoDetected?: boolean) => {
    setUserLocation(loc);
    if (typeof demoDetected === "boolean" && demoDetected) {
      setDemoMode(true);
    }
    setLocationModalOpen(false);
    setErrorBanner(null);
  };

  // Step 1: Insert Coin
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
    }, 540);
  };

  const handleRefillCoins = () => {
    soundEngine.playRefillChime();
    setErrorBanner(null);
    setCoins(3);
  };

  // Step 2: Twist Handle 360° & Roll Open Singapore Spot
  const handleTriggerCrank = async () => {
    if (!userLocation) {
      setLocationModalOpen(true);
      return;
    }
    if (phase !== "ready_to_crank") return;

    setErrorBanner(null);
    setPhase("cranking");

    // Tactile ratchet clicks across the 360-degree turn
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
      window.setTimeout(resolve, 1080)
    );

    try {
      const [apiResult] = await Promise.all([
        requestGachaRoll({
          lat: userLocation.lat,
          lng: userLocation.lng,
          filters,
          excludeIds: recentIds,
        }),
        minSpinDelay,
      ]);

      setDemoMode(apiResult.demoMode);
      setDroppedRarity(apiResult.place.rarity);
      setPendingPlace({
        place: apiResult.place,
        cycleReset: apiResult.cycleReset,
      });

      soundEngine.playCapsuleThud();
      setPhase("capsule_dropped");
    } catch (err) {
      tickTimers.forEach((t) => window.clearTimeout(t));
      // Refund coin when no open places matched strict filter combo
      setCoins((c) => Math.min(3, c + 1));
      setPhase("idle");
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "No open spots matched right now — coin refunded! Try relaxing a filter."
      );
    }
  };

  // Step 3: Crack Dropped Capsule Open
  const handleCrackCapsule = () => {
    if (phase !== "capsule_dropped" || !pendingPlace) return;

    const isRare = pendingPlace.place.rarity === "rainbow";
    soundEngine.playCapsuleCrackPop(isRare);
    setPhase("cracking");
    rememberPlaceId(pendingPlace.place.id);

    window.setTimeout(() => {
      setRevealedPlace(pendingPlace);
      setRecentPlaces((prev) =>
        [
          pendingPlace.place,
          ...prev.filter((p) => p.id !== pendingPlace.place.id),
        ].slice(0, 5)
      );
      setPendingPlace(null);
      setPhase("idle");
    }, 460);
  };

  return (
    <div className="relative min-h-dvh flex flex-col justify-between storybook-paper">
      {/* Pastel Singapore HDB Void Deck Background Illustration */}
      <VoidDeckScene />

      {/* =================================================================== */}
      {/* TOP BAR: HDB BLOCK SIGN · LOCATION CHIP · DEMO BADGE · SOUND TOGGLE */}
      {/* =================================================================== */}
      <header className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center gap-2.5 px-3.5 pt-4 sm:pt-5">
        <div className="flex w-full items-center justify-between gap-2">
          {/* Cute HDB Block Sign Header */}
          <div className="inline-flex items-center gap-2 rounded-2xl border-[2.5px] border-[#3D3535] bg-[#CDE7FF] px-3 py-1.5 shadow-[0_3px_0_#3D3535]">
            <span className="rounded-lg border-[1.8px] border-[#3D3535] bg-[#FFF9F0] px-1.5 py-0.5 font-mono-code text-[11px] font-bold text-[#3D3535]">
              BLK 888
            </span>
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#3D3535]">
              Igatchaeats
            </h1>
          </div>

          {/* Right Controls: Location Button + Persistent Mute/Unmute */}
          <div className="flex items-center gap-2">
            <button
              id="open-location-picker-btn"
              type="button"
              onClick={() => {
                soundEngine.playUiTap();
                setLocationModalOpen(true);
              }}
              className="ink-pill inline-flex max-w-[170px] sm:max-w-[220px] items-center gap-1.5 rounded-full bg-[#FFF9F0] px-3 py-1.5 text-xs font-bold text-[#3D3535]"
              title="Change Singapore location, MRT station, or postal code"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#3D3535]" />
              <span className="truncate">
                {userLocation ? userLocation.label : "Set SG Location"}
              </span>
            </button>

            <button
              id="toggle-sound-mute-btn"
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? "Unmute sound effects" : "Mute sound effects"}
              title={isMuted ? "Unmute gacha sounds" : "Mute gacha sounds"}
              className={`ink-pill inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                isMuted ? "bg-[#FFF2DF] text-[#3D3535]/65" : "bg-[#FFF1A8] text-[#3D3535]"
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

        {/* Tagline + Automatic Demo Mode Badge */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-center">
          <p className="text-xs sm:text-sm font-medium text-[#3D3535]/80">
            Void deck food gacha · Roll an{" "}
            <strong className="font-bold text-[#3D3535]">open</strong> Singapore
            makan spot within walking distance!
          </p>

          {demoMode && (
            <span
              id="demo-mode-badge"
              className="inline-flex items-center gap-1 rounded-full border-[1.8px] border-[#3D3535] bg-[#FFF1A8] px-2.5 py-0.5 font-mono-code text-[10px] font-bold text-[#3D3535] shadow-[0_1.5px_0_#3D3535]"
              title="Add GOOGLE_MAPS_API_KEY in .env.local to query live Google Places API (New)"
            >
              <Sparkles className="h-3 w-3" />
              Demo Mode (Sample SG Data)
            </span>
          )}
        </div>
      </header>

      {/* =================================================================== */}
      {/* MAIN VOID DECK STAGE: FILTERS + CENTERPIECE GACHAPON MACHINE        */}
      {/* =================================================================== */}
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3.5 px-3.5 py-3">
        <FilterBar
          filters={filters}
          disabled={phase !== "idle" && phase !== "ready_to_crank"}
          onChange={setFilters}
        />

        <GachaponMachine
          phase={phase}
          coins={coins}
          droppedRarity={droppedRarity}
          errorBanner={errorBanner}
          onInsertCoin={handleInsertCoin}
          onRefillCoins={handleRefillCoins}
          onTriggerCrank={handleTriggerCrank}
          onCrackCapsule={handleCrackCapsule}
        />

        {/* Session Recent Rolls Strip (Quick Re-open Previous Capsule!) */}
        {recentPlaces.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 max-w-md">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3D3535]/70 mr-1">
              <History className="h-3 w-3" />
              Rolled:
            </span>
            {recentPlaces.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiTap();
                  setRevealedPlace({ place: item });
                }}
                className="rounded-full border-[1.6px] border-[#3D3535] bg-[#FFF9F0]/95 px-2.5 py-0.5 text-[11px] font-bold text-[#3D3535] hover:bg-[#FFD6BA] transition truncate max-w-[150px]"
              >
                {item.name}
              </button>
            ))}
          </div>
        )}
      </main>

      {/* =================================================================== */}
      {/* COZY FOOTER                                                         */}
      {/* =================================================================== */}
      <footer className="relative z-10 mx-auto w-full max-w-2xl px-4 pb-3 pt-1 text-center text-[11px] font-medium text-[#3D3535]/65">
        BLK 888 Void Deck · Singapore Only · Zero Location Storage
      </footer>

      {/* Privacy-First Location Consent & Singapore MRT / Postal Modal */}
      <LocationModal
        isOpen={locationModalOpen}
        currentLocation={userLocation}
        onSelectLocation={handleSelectLocation}
        onClose={userLocation ? () => setLocationModalOpen(false) : undefined}
      />

      {/* Rolled Restaurant Reveal Card Modal */}
      <RevealModal
        place={revealedPlace?.place ?? null}
        userLocation={userLocation}
        demoMode={demoMode}
        cycleReset={revealedPlace?.cycleReset}
        onSpinAgain={() => setRevealedPlace(null)}
      />
    </div>
  );
}
