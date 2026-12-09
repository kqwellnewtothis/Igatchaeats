"use client";

import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import { Coins, RotateCw, Sparkles } from "lucide-react";
import { RARITY_CONFIG } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type { CapsuleRarity } from "@/lib/types";

export type MachinePhase =
  | "idle"
  | "inserting_coin"
  | "ready_to_crank"
  | "cranking"
  | "capsule_dropped"
  | "cracking";

interface GachaponMachineProps {
  phase: MachinePhase;
  coins: number;
  droppedRarity: CapsuleRarity;
  errorBanner: string | null;
  onInsertCoin: () => void;
  onRefillCoins: () => void;
  onTriggerCrank: () => void;
  onCrackCapsule: () => void;
}

interface DomeCapsuleSpec {
  id: number;
  rarity: CapsuleRarity;
  left: string;
  bottom: string;
  rotate: number;
  size: number;
  shakeX: number[];
  shakeY: number[];
}

const DOME_CAPSULES: DomeCapsuleSpec[] = [
  {
    id: 1,
    rarity: "mint",
    left: "8%",
    bottom: "8%",
    rotate: -18,
    size: 46,
    shakeX: [0, 22, -14, 28, -8, 0],
    shakeY: [0, -34, -12, -46, -18, 0],
  },
  {
    id: 2,
    rarity: "blue",
    left: "24%",
    bottom: "6%",
    rotate: 22,
    size: 48,
    shakeX: [0, -24, 18, -16, 20, 0],
    shakeY: [0, -48, -16, -38, -10, 0],
  },
  {
    id: 3,
    rarity: "rainbow",
    left: "41%",
    bottom: "7%",
    rotate: -8,
    size: 50,
    shakeX: [0, 16, -26, 22, -14, 0],
    shakeY: [0, -56, -20, -64, -15, 0],
  },
  {
    id: 4,
    rarity: "gold",
    left: "59%",
    bottom: "6%",
    rotate: 28,
    size: 47,
    shakeX: [0, -28, 15, -22, 12, 0],
    shakeY: [0, -40, -18, -52, -14, 0],
  },
  {
    id: 5,
    rarity: "mint",
    left: "75%",
    bottom: "9%",
    rotate: -26,
    size: 45,
    shakeX: [0, -18, -32, 12, -16, 0],
    shakeY: [0, -36, -24, -44, -12, 0],
  },
  {
    id: 6,
    rarity: "gold",
    left: "15%",
    bottom: "27%",
    rotate: 35,
    size: 45,
    shakeX: [0, 30, -12, 24, -10, 0],
    shakeY: [0, -32, 10, -40, -6, 0],
  },
  {
    id: 7,
    rarity: "mint",
    left: "33%",
    bottom: "26%",
    rotate: -32,
    size: 46,
    shakeX: [0, -20, 28, -18, 16, 0],
    shakeY: [0, -42, 8, -36, -8, 0],
  },
  {
    id: 8,
    rarity: "blue",
    left: "51%",
    bottom: "25%",
    rotate: 14,
    size: 48,
    shakeX: [0, 24, -22, 18, -12, 0],
    shakeY: [0, -38, 12, -48, -10, 0],
  },
  {
    id: 9,
    rarity: "blue",
    left: "68%",
    bottom: "28%",
    rotate: -19,
    size: 45,
    shakeX: [0, -26, 14, -24, 10, 0],
    shakeY: [0, -34, 10, -38, -6, 0],
  },
  {
    id: 10,
    rarity: "rainbow",
    left: "25%",
    bottom: "46%",
    rotate: 19,
    size: 46,
    shakeX: [0, 22, -18, 26, -12, 0],
    shakeY: [0, -24, 16, -28, 6, 0],
  },
  {
    id: 11,
    rarity: "gold",
    left: "44%",
    bottom: "47%",
    rotate: -24,
    size: 45,
    shakeX: [0, -22, 20, -16, 14, 0],
    shakeY: [0, -26, 18, -22, 8, 0],
  },
  {
    id: 12,
    rarity: "mint",
    left: "61%",
    bottom: "45%",
    rotate: 29,
    size: 44,
    shakeX: [0, -18, 14, -28, 10, 0],
    shakeY: [0, -22, 16, -26, 6, 0],
  },
];

function CapsuleBall({
  rarity,
  size = 48,
  className = "",
}: {
  rarity: CapsuleRarity;
  size?: number;
  className?: string;
}) {
  const isRainbow = rarity === "rainbow";
  const color = RARITY_CONFIG[rarity].fillHex;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-full border-[2.4px] border-[#3D3535] overflow-hidden shadow-[0_2.5px_0_rgba(61,53,53,0.45)] ${className}`}
    >
      {/* Translucent Frosted Cream Top Dome */}
      <div className="h-1/2 w-full bg-[#FFFDF9]/95 border-b-[2px] border-[#3D3535]" />
      {/* Rarity Colored Bottom Half */}
      <div
        className={`h-1/2 w-full ${isRainbow ? "capsule-rainbow" : ""}`}
        style={isRainbow ? undefined : { backgroundColor: color }}
      />
      {/* Center Clasp Button */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-2.5 w-4 rounded-full border-[1.8px] border-[#3D3535] bg-white" />
      {/* Glossy Specular Highlight */}
      <div className="absolute left-[18%] top-[14%] h-[22%] w-[32%] -rotate-20 rounded-full bg-white/85" />
      {isRainbow && (
        <span className="absolute right-[14%] bottom-[12%] text-[9px] leading-none font-bold text-[#3D3535]">
          ★
        </span>
      )}
    </div>
  );
}

export function GachaponMachine({
  phase,
  coins,
  droppedRarity,
  errorBanner,
  onInsertCoin,
  onRefillCoins,
  onTriggerCrank,
  onCrackCapsule,
}: GachaponMachineProps) {
  const [dragAngle, setDragAngle] = useState(0);
  const [crankSpinCount, setCrankSpinCount] = useState(0);
  const dragStartRef = useRef<{ x: number; y: number; lastTick: number } | null>(
    null
  );

  // Increment rotation target whenever cranking begins so Framer Motion smoothly rotates +360 deg
  useEffect(() => {
    if (phase === "cranking") {
      setDragAngle(0);
      setCrankSpinCount((c) => c + 1);
    }
  }, [phase]);

  const firePastelConfetti = (isRare: boolean) => {
    try {
      confetti({
        particleCount: isRare ? 95 : 65,
        spread: isRare ? 85 : 68,
        origin: { y: 0.65 },
        colors: ["#FFD6BA", "#C8F2E0", "#CDE7FF", "#FFF1A8", "#FFD4E2"],
        scalar: 0.95,
      });
    } catch {
      // ignore confetti canvas error in headless environments
    }
  };

  const handleCapsuleTap = () => {
    if (phase !== "capsule_dropped") return;
    firePastelConfetti(droppedRarity === "rainbow");
    onCrackCapsule();
  };

  // Drag-to-twist OR tap-to-twist crank interaction
  const handleCrankPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== "ready_to_crank") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, lastTick: 0 };
  };

  const handleCrankPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== "ready_to_crank" || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const distance = Math.min(160, Math.max(0, dx + dy * 0.6));
    setDragAngle(distance * 1.4);

    const tickBucket = Math.floor(distance / 28);
    if (tickBucket > dragStartRef.current.lastTick) {
      dragStartRef.current.lastTick = tickBucket;
      soundEngine.playCrankTick(tickBucket);
    }

    if (distance >= 95) {
      dragStartRef.current = null;
      onTriggerCrank();
    }
  };

  const handleCrankPointerUp = () => {
    if (phase !== "ready_to_crank") return;
    if (dragStartRef.current) {
      dragStartRef.current = null;
      setDragAngle(0);
      onTriggerCrank();
    }
  };

  const statusText = (() => {
    switch (phase) {
      case "idle":
        return coins > 0 ? "INSERT 1 COIN" : "OUT OF COINS!";
      case "inserting_coin":
        return "CLINK! READY";
      case "ready_to_crank":
        return "TWIST HANDLE ↻";
      case "cranking":
        return "ROLLING SG...";
      case "capsule_dropped":
        return "TAP CAPSULE!";
      case "cracking":
        return "POP! MAKAN!";
    }
  })();

  return (
    <div className="relative flex w-full max-w-md flex-col items-center">
      {/* Error / Helpful Retry Banner */}
      <AnimatePresence>
        {errorBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-3 w-full rounded-2xl border-2 border-[#3D3535] bg-[#FFF1A8] px-3.5 py-2.5 text-center text-xs font-bold text-[#3D3535] shadow-[0_3px_0_#3D3535]"
          >
            {errorBanner}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* ILLUSTRATED 2D PASTEL GACHAPON MACHINE                                */}
      {/* ===================================================================== */}
      <motion.div
        animate={
          phase === "cranking"
            ? {
                rotate: [0, -1.2, 1.4, -1.1, 1.1, -0.6, 0],
                y: [0, -2, 1, -2, 0],
              }
            : { rotate: 0, y: 0 }
        }
        transition={
          phase === "cranking"
            ? { duration: 0.45, repeat: Infinity }
            : { duration: 0.2 }
        }
        className="relative w-[304px] sm:w-[336px] select-none"
      >
        {/* 1. TOP METAL CAP & KNOB */}
        <div className="relative mx-auto flex flex-col items-center">
          {/* Cute Top Finial Knob */}
          <div className="h-4 w-12 rounded-t-full border-x-[2.8px] border-t-[2.8px] border-[#3D3535] bg-[#FFF1A8]" />
          {/* Arched Pastel Peach Lid */}
          <div className="relative z-10 flex h-11 w-[264px] sm:w-[292px] items-center justify-between rounded-t-3xl border-[3px] border-[#3D3535] bg-[#FFD6BA] px-4 shadow-[inset_0_3px_0_rgba(255,255,255,0.65)]">
            <span className="h-2.5 w-2.5 rounded-full border-[1.8px] border-[#3D3535] bg-[#FFF9F0]" />
            <span className="font-display text-xs sm:text-sm font-bold tracking-wider text-[#3D3535]">
              IGATCHA · 888
            </span>
            <span className="h-2.5 w-2.5 rounded-full border-[1.8px] border-[#3D3535] bg-[#FFF9F0]" />
          </div>
        </div>

        {/* 2. CLEAR ACRYLIC CAPSULE DOME */}
        <div className="relative mx-auto -mt-[3px] h-40 sm:h-44 w-[256px] sm:w-[284px] overflow-hidden border-x-[3px] border-b-[3px] border-[#3D3535] bg-gradient-to-b from-[#E9F5FF]/70 via-[#FFFDF9]/55 to-[#CDE7FF]/40 backdrop-blur-[1.5px]">
          {/* Soft Inner Back Reflection */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.75),transparent_60%)]" />

          {/* Bouncing Pastel Capsules Inside Dome */}
          {DOME_CAPSULES.map((cap, idx) => (
            <motion.div
              key={cap.id}
              style={{
                left: cap.left,
                bottom: cap.bottom,
              }}
              animate={
                phase === "cranking"
                  ? {
                      x: cap.shakeX,
                      y: cap.shakeY,
                      rotate: [
                        cap.rotate,
                        cap.rotate + 110,
                        cap.rotate - 85,
                        cap.rotate + 145,
                        cap.rotate,
                      ],
                    }
                  : {
                      x: 0,
                      y: [0, -2.5, 0],
                      rotate: cap.rotate,
                    }
              }
              transition={
                phase === "cranking"
                  ? {
                      duration: 0.52,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }
                  : {
                      duration: 2.6 + (idx % 4) * 0.35,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: idx * 0.12,
                    }
              }
              className="absolute"
            >
              <CapsuleBall rarity={cap.rarity} size={cap.size} />
            </motion.div>
          ))}

          {/* Curved Acrylic Glass Glare Highlight on Left & Right */}
          <div className="pointer-events-none absolute left-3 top-3 bottom-6 w-4 rounded-full bg-white/60" />
          <div className="pointer-events-none absolute left-9 top-3 h-8 w-2 rounded-full bg-white/45" />
          <div className="pointer-events-none absolute right-3 top-6 bottom-8 w-2 rounded-full bg-[#CDE7FF]/50" />
        </div>

        {/* Rarity Legend Collar */}
        <div className="relative z-10 mx-auto -mt-[3px] flex w-[278px] sm:w-[308px] items-center justify-center gap-2.5 rounded-xl border-[3px] border-[#3D3535] bg-[#FFF9F0] px-2.5 py-1.5 text-[10px] font-bold text-[#3D3535]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full border border-[#3D3535] bg-[#C8F2E0]" />
            $ Hawker
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full border border-[#3D3535] bg-[#CDE7FF]" />
            $$ Cafe
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full border border-[#3D3535] bg-[#FFF1A8]" />
            $$$ Treat
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full border border-[#3D3535] capsule-rainbow" />
            ★ Rare
          </span>
        </div>

        {/* 3. CHUNKY LOWER MACHINE BODY (COIN SLOT + CRANK + DISPENSER CHUTE) */}
        <div className="relative mx-auto -mt-[3px] w-[288px] sm:w-[320px] rounded-b-[30px] border-[3px] border-[#3D3535] bg-[#FFD6BA] px-4 pt-3.5 pb-4 shadow-[0_8px_0_#3D3535]">
          {/* Top Inner Highlight */}
          <div className="pointer-events-none absolute inset-x-3 top-1.5 h-1.5 rounded-full bg-white/45" />

          {/* Recessed Cream Control Plate */}
          <div className="relative flex items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[#3D3535] bg-[#FFF9F0] p-3">
            {/* LEFT: Status Ticker + Coin Slot */}
            <div className="flex flex-col items-center gap-2 w-[44%]">
              {/* Mechanical Status Display */}
              <div
                className={`w-full rounded-lg border-2 border-[#3D3535] px-2 py-1 text-center font-mono-code text-[10px] font-bold tracking-tight ${
                  phase === "ready_to_crank" || phase === "capsule_dropped"
                    ? "bg-[#C8F2E0] text-[#3D3535]"
                    : phase === "cranking"
                    ? "bg-[#FFF1A8] text-[#3D3535]"
                    : "bg-[#FFF2DF] text-[#3D3535]"
                }`}
              >
                {statusText}
              </div>

              {/* Interactive Coin Slot Plate */}
              <div className="relative flex items-center justify-center">
                <button
                  id="machine-coin-slot-btn"
                  type="button"
                  disabled={phase !== "idle" || coins <= 0}
                  onClick={onInsertCoin}
                  aria-label="Insert coin into slot"
                  className={`group relative flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-[2.5px] border-[#3D3535] bg-[#CDE7FF] shadow-[0_3px_0_#3D3535] transition ${
                    phase === "idle" && coins > 0
                      ? "cursor-pointer hover:-translate-y-0.5 active:translate-y-0.5 ring-4 ring-[#FFF1A8]/90 animate-pulse"
                      : "opacity-90"
                  }`}
                >
                  {/* Vertical Slit */}
                  <div className="h-9 w-2.5 rounded-full border-2 border-[#3D3535] bg-[#3D3535]" />
                  <span className="mt-0.5 font-mono-code text-[8px] font-bold text-[#3D3535]">
                    1 COIN
                  </span>
                </button>

                {/* Animated Brass Coin Flying Into Slot */}
                <AnimatePresence>
                  {phase === "inserting_coin" && (
                    <motion.div
                      key="animated-coin"
                      initial={{ opacity: 0, y: 42, x: -24, scale: 1, rotate: -20 }}
                      animate={{
                        opacity: [1, 1, 1, 0],
                        y: [36, -2, -2, -2],
                        x: [-20, 0, 0, 0],
                        scaleX: [1, 0.32, 0.18, 0.12],
                        scaleY: [1, 0.95, 0.85, 0.5],
                        rotate: [-20, 0, 0, 0],
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.52, ease: "easeInOut" }}
                      className="pointer-events-none absolute z-20 flex h-10 w-10 items-center justify-center rounded-full border-[2.5px] border-[#3D3535] bg-[#FFF1A8] font-mono-code text-[10px] font-bold text-[#3D3535] shadow-md"
                    >
                      $1
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* RIGHT: Rotatable 360° Crank Handle */}
            <div className="flex flex-col items-center justify-center w-[56%]">
              <div className="relative flex items-center justify-center">
                {/* Circular Guide Ring */}
                <div
                  className={`rounded-full p-1.5 transition ${
                    phase === "ready_to_crank"
                      ? "bg-[#FFF1A8] ring-4 ring-[#C8F2E0]"
                      : "bg-[#FFF2DF]"
                  } border-2 border-dashed border-[#3D3535]/45`}
                >
                  <motion.button
                    id="machine-crank-handle-btn"
                    type="button"
                    aria-label="Twist gachapon crank handle 360 degrees"
                    disabled={phase !== "ready_to_crank"}
                    onPointerDown={handleCrankPointerDown}
                    onPointerMove={handleCrankPointerMove}
                    onPointerUp={handleCrankPointerUp}
                    animate={{
                      rotate: crankSpinCount * 360 + dragAngle,
                    }}
                    transition={
                      dragAngle > 0
                        ? { duration: 0 }
                        : {
                            duration: 1.05,
                            ease: [0.22, 1, 0.36, 1],
                          }
                    }
                    className={`relative flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-[#3D3535] bg-white shadow-[0_4px_0_#3D3535] touch-none ${
                      phase === "ready_to_crank"
                        ? "cursor-grab active:cursor-grabbing"
                        : "cursor-default"
                    }`}
                  >
                    {/* Inner Pastel Blue Dial Plate */}
                    <div className="h-14 w-14 rounded-full border-2 border-[#3D3535] bg-[#CDE7FF]" />
                    {/* Chunky Butter-Yellow Cross Handle Bar */}
                    <div className="absolute h-5 w-[74px] rounded-full border-[2.5px] border-[#3D3535] bg-[#FFF1A8] shadow-[0_2px_0_#3D3535] flex items-center justify-between px-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#3D3535]" />
                      <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[#3D3535] bg-[#FFD6BA]" />
                      <span className="h-2 w-2 rounded-full bg-[#3D3535]" />
                    </div>
                  </motion.button>
                </div>
              </div>
              <span className="mt-1.5 font-display text-[11px] font-bold text-[#3D3535]/85">
                {phase === "ready_to_crank"
                  ? "Tap or drag handle ↻"
                  : "360° Crank"}
              </span>
            </div>
          </div>

          {/* BOTTOM: Dispenser Chute & Dropped Capsule */}
          <div className="mt-3.5 flex items-center justify-between gap-3 px-1">
            {/* Decorative Speaker Louvers Left */}
            <div className="flex flex-col gap-1.5 pl-1">
              <span className="h-1.5 w-7 rounded-full bg-[#3D3535]/30" />
              <span className="h-1.5 w-7 rounded-full bg-[#3D3535]/30" />
              <span className="h-1.5 w-7 rounded-full bg-[#3D3535]/30" />
            </div>

            {/* Central Recessed Dispenser Chute */}
            <div className="relative flex h-20 w-36 items-center justify-center overflow-visible rounded-2xl border-[3px] border-[#3D3535] bg-[#3D3535]/85 shadow-[inset_0_4px_8px_rgba(0,0,0,0.35)]">
              {/* Swinging Flap Door */}
              <motion.div
                animate={
                  phase === "capsule_dropped" || phase === "cracking"
                    ? { rotateX: 52, y: -12, opacity: 0.5 }
                    : { rotateX: 0, y: 0, opacity: 1 }
                }
                transition={{ type: "spring", stiffness: 280, damping: 18 }}
                className="pointer-events-none absolute inset-x-2 top-1.5 flex h-12 items-center justify-center rounded-xl border-2 border-[#3D3535] bg-[#FFF9F0]/90"
              >
                <span className="font-mono-code text-[9px] font-bold tracking-widest text-[#3D3535]/55">
                  PUSH · CHUTE
                </span>
              </motion.div>

              {/* Dropped Rarity Capsule Ready to Crack Open */}
              <AnimatePresence>
                {phase === "capsule_dropped" && (
                  <motion.button
                    id="dropped-capsule-btn"
                    key="dropped-capsule"
                    type="button"
                    onClick={handleCapsuleTap}
                    initial={{ y: -52, scale: 0.7, rotate: -25, opacity: 0 }}
                    animate={{
                      y: [-52, 6, -8, 2],
                      scale: [0.75, 1.06, 0.97, 1.03],
                      rotate: [-25, 14, -8, 4],
                      opacity: 1,
                    }}
                    exit={{ scale: 1.25, opacity: 0 }}
                    transition={{ duration: 0.55, ease: "easeOut" }}
                    aria-label="Tap dropped capsule to crack it open"
                    className="group relative z-20 cursor-pointer focus:outline-none"
                  >
                    <motion.div
                      animate={{
                        rotate: [-5, 6, -5],
                        scale: [1, 1.07, 1],
                      }}
                      transition={{
                        duration: 1.1,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    >
                      <CapsuleBall rarity={droppedRarity} size={56} />
                    </motion.div>
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-[#3D3535] bg-[#FFF1A8] px-2 py-0.5 font-display text-[10px] font-bold text-[#3D3535] shadow-[0_2px_0_#3D3535]">
                      Tap to crack! ✨
                    </span>
                  </motion.button>
                )}

                {/* Crack-Open Two-Half Split Animation */}
                {phase === "cracking" && (
                  <motion.div
                    key="cracking-halves"
                    className="pointer-events-none relative z-30 flex items-center justify-center"
                  >
                    {/* Top Frosted Shell Flying Up-Left */}
                    <motion.div
                      initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                      animate={{ x: -28, y: -34, rotate: -38, opacity: 0 }}
                      transition={{ duration: 0.48, ease: "easeOut" }}
                      className="absolute h-7 w-14 rounded-t-full border-[2.5px] border-[#3D3535] bg-[#FFFDF9]"
                    />
                    {/* Bottom Colored Shell Flying Down-Right */}
                    <motion.div
                      initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                      animate={{ x: 28, y: 26, rotate: 34, opacity: 0 }}
                      transition={{ duration: 0.48, ease: "easeOut" }}
                      className={`absolute h-7 w-14 rounded-b-full border-[2.5px] border-[#3D3535] ${
                        droppedRarity === "rainbow" ? "capsule-rainbow" : ""
                      }`}
                      style={
                        droppedRarity === "rainbow"
                          ? undefined
                          : {
                              backgroundColor:
                                RARITY_CONFIG[droppedRarity].fillHex,
                            }
                      }
                    />
                    {/* Starlight Burst */}
                    <motion.div
                      initial={{ scale: 0.4, opacity: 1 }}
                      animate={{ scale: 2.1, opacity: 0 }}
                      transition={{ duration: 0.48 }}
                      className="h-12 w-12 rounded-full bg-[#FFF1A8]"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Decorative Void Deck Serial Stamp Right */}
            <div className="flex flex-col items-end pr-1 font-mono-code text-[9px] font-bold text-[#3D3535]/55">
              <span>SG-888</span>
              <span>LVL 01</span>
            </div>
          </div>
        </div>

        {/* Cute Machine Feet + Grounded Floor Shadow */}
        <div className="mx-auto flex w-[236px] justify-between px-3">
          <div className="h-3.5 w-8 rounded-b-lg border-x-[2.8px] border-b-[2.8px] border-[#3D3535] bg-[#3D3535]" />
          <div className="h-3.5 w-8 rounded-b-lg border-x-[2.8px] border-b-[2.8px] border-[#3D3535] bg-[#3D3535]" />
        </div>
        <div className="mx-auto -mt-1 h-3.5 w-[264px] rounded-full bg-[#3D3535]/18" />
      </motion.div>

      {/* ===================================================================== */}
      {/* TACTILE COIN WALLET & ONE-THUMB GAMEPLAY ACTION BAR                   */}
      {/* ===================================================================== */}
      <div className="mt-4 flex w-full flex-col items-center gap-2.5">
        {/* Session Coins Indicator */}
        <div className="flex items-center justify-between gap-3 rounded-full border-2 border-[#3D3535] bg-[#FFFDF8] px-3.5 py-1.5 shadow-[0_2.5px_0_#3D3535]">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-xs font-bold text-[#3D3535]">
              Session Coins:
            </span>
            <div className="flex items-center gap-1" aria-label={`${coins} of 3 coins remaining`}>
              {[0, 1, 2].map((idx) => {
                const active = idx < coins;
                return (
                  <motion.span
                    key={idx}
                    animate={active ? { scale: 1 } : { scale: 0.88 }}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-mono-code font-bold ${
                      active
                        ? "border-[#3D3535] bg-[#FFF1A8] text-[#3D3535] shadow-[0_1.5px_0_#3D3535]"
                        : "border-dashed border-[#3D3535]/35 bg-[#FFF2DF] text-[#3D3535]/30"
                    }`}
                  >
                    $
                  </motion.span>
                );
              })}
            </div>
          </div>

          {coins === 0 && phase === "idle" && (
            <button
              id="refill-coins-inline-btn"
              type="button"
              onClick={onRefillCoins}
              className="rounded-full border-[1.8px] border-[#3D3535] bg-[#C8F2E0] px-2.5 py-0.5 font-display text-xs font-bold text-[#3D3535] hover:bg-[#b5ebd4]"
            >
              + Refill 3 Coins
            </button>
          )}
        </div>

        {/* Step-Aware Big Tactile Button for Effortless One-Handed Mobile Play */}
        <div className="w-full max-w-[320px]">
          {phase === "idle" && coins > 0 && (
            <button
              id="primary-insert-coin-btn"
              type="button"
              onClick={onInsertCoin}
              className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FFF1A8] px-5 py-3.5 font-display text-base font-bold text-[#3D3535]"
            >
              <Coins className="h-5 w-5" />
              Insert Coin ({coins} left)
            </button>
          )}

          {phase === "idle" && coins === 0 && (
            <button
              id="primary-refill-coins-btn"
              type="button"
              onClick={onRefillCoins}
              className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C8F2E0] px-5 py-3.5 font-display text-base font-bold text-[#3D3535]"
            >
              <Coins className="h-5 w-5" />
              Refill Coins (+3 Makan Tokens!)
            </button>
          )}

          {phase === "inserting_coin" && (
            <button
              type="button"
              disabled
              className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FFF2DF] px-5 py-3.5 font-display text-base font-bold text-[#3D3535]/75"
            >
              Clink! Dropping coin...
            </button>
          )}

          {phase === "ready_to_crank" && (
            <button
              id="primary-twist-handle-btn"
              type="button"
              onClick={onTriggerCrank}
              className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#CDE7FF] px-5 py-3.5 font-display text-base font-bold text-[#3D3535]"
            >
              <RotateCw className="h-5 w-5" />
              Twist the Handle 360°!
            </button>
          )}

          {phase === "cranking" && (
            <button
              type="button"
              disabled
              className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FFD6BA] px-5 py-3.5 font-display text-base font-bold text-[#3D3535]"
            >
              <RotateCw className="h-5 w-5 animate-spin" />
              Rolling open SG food spots...
            </button>
          )}

          {(phase === "capsule_dropped" || phase === "cracking") && (
            <button
              id="primary-crack-capsule-btn"
              type="button"
              disabled={phase === "cracking"}
              onClick={handleCapsuleTap}
              className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl capsule-rainbow px-5 py-3.5 font-display text-base font-bold text-[#3D3535]"
            >
              <Sparkles className="h-5 w-5" />
              Crack Capsule Open!
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
