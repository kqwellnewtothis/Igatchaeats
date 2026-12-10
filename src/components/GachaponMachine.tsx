"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Coins, ReceiptText, RotateCw } from "lucide-react";
import { soundEngine } from "@/lib/sound";
import type { CapsuleColor, TransportMode } from "@/lib/types";
import { TRANSPORT_MODE_SPEC } from "@/lib/singapore";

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
  droppedColor: CapsuleColor;
  matchingCount: number | null;
  transportMode: TransportMode;
  errorBanner: string | null;
  onInsertCoin: () => void;
  onRefillCoins: () => void;
  onTriggerCrank: () => void;
  onCrackCapsule: () => void;
}

const CAPSULE_PALETTE: Record<
  CapsuleColor,
  { topGradient: string; glow: string; label: string }
> = {
  emerald: {
    topGradient:
      "radial-gradient(circle at 32% 28%, #6FF7A8 0%, #16A858 55%, #095C2E 100%)",
    glow: "rgba(22, 168, 88, 0.45)",
    label: "$ Hawker / Local",
  },
  cobalt: {
    topGradient:
      "radial-gradient(circle at 32% 28%, #7CC4FF 0%, #1A6FD8 55%, #0B3978 100%)",
    glow: "rgba(26, 111, 216, 0.45)",
    label: "$$ Casual / Cafe",
  },
  amber: {
    topGradient:
      "radial-gradient(circle at 32% 28%, #FFE787 0%, #D99B16 55%, #7D5305 100%)",
    glow: "rgba(217, 155, 22, 0.45)",
    label: "$$$ Restaurant",
  },
  crimson: {
    topGradient:
      "radial-gradient(circle at 32% 28%, #FF8A85 0%, #D92924 55%, #750E0B 100%)",
    glow: "rgba(217, 41, 36, 0.45)",
    label: "★ 4.5+ Top Rated",
  },
};

const FRONT_CHAMBER_CAPSULES: Array<{
  id: number;
  color: CapsuleColor;
  left: string;
  bottom: string;
  size: number;
  rot: number;
}> = [
  { id: 1, color: "emerald", left: "4%", bottom: "4%", size: 42, rot: -16 },
  { id: 2, color: "crimson", left: "21%", bottom: "2%", size: 44, rot: 22 },
  { id: 3, color: "cobalt", left: "39%", bottom: "5%", size: 43, rot: -9 },
  { id: 4, color: "amber", left: "58%", bottom: "3%", size: 44, rot: 19 },
  { id: 5, color: "emerald", left: "76%", bottom: "5%", size: 42, rot: -25 },
  { id: 6, color: "amber", left: "12%", bottom: "22%", size: 40, rot: 31 },
  { id: 7, color: "emerald", left: "31%", bottom: "20%", size: 42, rot: -21 },
  { id: 8, color: "crimson", left: "50%", bottom: "23%", size: 41, rot: 15 },
  { id: 9, color: "cobalt", left: "69%", bottom: "21%", size: 41, rot: -18 },
];

const SIDE_CHAMBER_CAPSULES: Array<{
  id: number;
  color: CapsuleColor;
  left: string;
  bottom: string;
  size: number;
  rot: number;
}> = [
  { id: 101, color: "emerald", left: "8%", bottom: "4%", size: 34, rot: 15 },
  { id: 102, color: "amber", left: "44%", bottom: "6%", size: 35, rot: -20 },
  { id: 103, color: "crimson", left: "14%", bottom: "22%", size: 35, rot: -12 },
  { id: 104, color: "cobalt", left: "46%", bottom: "25%", size: 34, rot: 24 },
  { id: 105, color: "emerald", left: "10%", bottom: "41%", size: 34, rot: 28 },
  { id: 106, color: "crimson", left: "42%", bottom: "44%", size: 33, rot: -16 },
  { id: 107, color: "cobalt", left: "16%", bottom: "60%", size: 33, rot: -8 },
  { id: 108, color: "amber", left: "45%", bottom: "62%", size: 32, rot: 19 },
];

/** 3D Glossy Spherical Capsule with Translucent Base & Folded Thermal Receipt Slip Inside */
function RealisticCapsule3D({
  color,
  size = 44,
  rotation = 0,
}: {
  color: CapsuleColor;
  size?: number;
  rotation?: number;
}) {
  const palette = CAPSULE_PALETTE[color];
  return (
    <div
      style={{
        width: size,
        height: size,
        transform: `rotate(${rotation}deg)`,
        boxShadow:
          "0 6px 12px rgba(0,0,0,0.45), inset 0 -3px 6px rgba(0,0,0,0.35)",
      }}
      className="relative rounded-full overflow-hidden"
    >
      {/* Colored Glossy Upper Hemisphere */}
      <div
        className="h-1/2 w-full border-b border-black/40"
        style={{ background: palette.topGradient }}
      />

      {/* Translucent Smoked-Clear Lower Hemisphere Revealing Curled Paper Receipt Slip */}
      <div
        className="relative h-1/2 w-full flex items-center justify-center"
        style={{
          background:
            "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.72) 0%, rgba(220,226,232,0.52) 60%, rgba(150,160,170,0.62) 100%)",
        }}
      >
        {/* Tiny Rolled White Thermal Paper Receipt Visible Inside Capsule! */}
        <div
          className="h-[54%] w-[64%] -rotate-6 rounded-[2px] bg-[#FAF8F2] shadow-xs flex flex-col justify-evenly px-1"
          style={{
            border: "0.5px solid rgba(0,0,0,0.18)",
          }}
        >
          <span className="block h-[1px] w-full bg-neutral-700/45" />
          <span className="block h-[1px] w-4/5 bg-neutral-700/35" />
          <span className="block h-[1px] w-3/5 bg-neutral-700/35" />
        </div>
      </div>

      {/* Equatorial Plastic Seam Ring */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-white/35 shadow-[0_1px_2px_rgba(0,0,0,0.45)]" />

      {/* 3D Spherical Specular Light Glint */}
      <div
        className="pointer-events-none absolute left-[18%] top-[13%] h-[22%] w-[34%] -rotate-25 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 78%)",
        }}
      />
    </div>
  );
}

export function GachaponMachine({
  phase,
  coins,
  droppedColor,
  matchingCount,
  transportMode,
  errorBanner,
  onInsertCoin,
  onRefillCoins,
  onTriggerCrank,
  onCrackCapsule,
}: GachaponMachineProps) {
  const [dragAngle, setDragAngle] = useState(0);
  const [crankSpinCount, setCrankSpinCount] = useState(0);
  const [tilt, setTilt] = useState({ rx: 3.5, ry: -13 });
  const dragStartRef = useRef<{ x: number; y: number; lastTick: number } | null>(
    null
  );

  useEffect(() => {
    if (phase === "cranking") {
      setDragAngle(0);
      setCrankSpinCount((c) => c + 1);
    }
  }, [phase]);

  const handleStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: 3.5 - ny * 7,
      ry: -13 + nx * 12,
    });
  };

  const handleStageLeave = () => {
    setTilt({ rx: 3.5, ry: -13 });
  };

  // Drag or click the 3D chrome bar knob
  const handleCrankPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== "ready_to_crank") return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, lastTick: 0 };
  };

  const handleCrankPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== "ready_to_crank" || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const dist = Math.min(160, Math.max(0, dx + dy * 0.6));
    setDragAngle(dist * 1.45);

    const bucket = Math.floor(dist / 26);
    if (bucket > dragStartRef.current.lastTick) {
      dragStartRef.current.lastTick = bucket;
      soundEngine.playCrankTick(bucket);
    }

    if (dist >= 90) {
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

  const modeInfo = TRANSPORT_MODE_SPEC[transportMode];

  return (
    <div className="relative flex w-full max-w-md flex-col items-center">
      {/* Honest Radius / Filter Alert Banner */}
      <AnimatePresence>
        {errorBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mb-3 w-full rounded-xl border border-amber-400/45 bg-neutral-900/92 px-3.5 py-2.5 text-center text-xs font-medium text-amber-200 shadow-lg backdrop-blur-md"
          >
            {errorBanner}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* 3D PERSPECTIVE SINGAPORE MAMA-SHOP BOXY GACHAPON MACHINE (image_2)    */}
      {/* ===================================================================== */}
      <div
        onPointerMove={handleStageMove}
        onPointerLeave={handleStageLeave}
        style={{ perspective: "1150px" }}
        className="relative flex flex-col items-center py-1 select-none"
      >
        <motion.div
          animate={
            phase === "cranking"
              ? {
                  rotateX: [tilt.rx, tilt.rx + 1.2, tilt.rx - 1, tilt.rx],
                  rotateY: [tilt.ry, tilt.ry - 1.4, tilt.ry + 1.2, tilt.ry],
                  y: [0, -1.5, 1, 0],
                }
              : {
                  rotateX: tilt.rx,
                  rotateY: tilt.ry,
                  y: 0,
                }
          }
          transition={
            phase === "cranking"
              ? { duration: 0.36, repeat: Infinity }
              : { type: "spring", stiffness: 180, damping: 22 }
          }
          className="preserve-3d relative w-[256px] sm:w-[276px]"
        >
          {/* ================================================================= */}
          {/* 1. 3D BEVELED RED ABS TOP LID (WITH RIGHT 3D SIDE FACE & LOCK)    */}
          {/* ================================================================= */}
          <div className="preserve-3d relative h-9 w-full">
            {/* Front Red Beveled Lid Face */}
            <div
              className="relative z-10 flex h-full w-full items-center justify-center rounded-t-[6px] border-b border-black/35"
              style={{
                background:
                  "linear-gradient(180deg, #F34B47 0%, #D62825 38%, #AC1B18 100%)",
                boxShadow:
                  "inset 0 2px 2px rgba(255,255,255,0.45), 0 3px 6px rgba(0,0,0,0.3)",
              }}
            >
              {/* Top Chrome Key Barrel Lock */}
              <div className="h-3.5 w-3.5 rounded-full metal-chrome flex items-center justify-center">
                <div className="h-1.5 w-[2px] bg-neutral-800" />
              </div>
            </div>

            {/* Right 3D Side Face of Red Lid (extruding -52px into -Z) */}
            <div
              className="absolute top-0 left-full h-full w-[48px] origin-left rounded-tr-[3px]"
              style={{
                transform: "rotateY(90deg)",
                background:
                  "linear-gradient(180deg, #B51D1A 0%, #82110F 100%)",
                boxShadow: "inset 0 2px 1px rgba(255,255,255,0.2)",
              }}
            />

            {/* Top 3D Flat Roof Plane (extruding -48px into -Z) */}
            <div
              className="absolute bottom-full left-0 h-[48px] w-full origin-bottom"
              style={{
                transform: "rotateX(90deg)",
                background:
                  "linear-gradient(180deg, #C6221F 0%, #F24D49 100%)",
              }}
            />
          </div>

          {/* ================================================================= */}
          {/* 2. 3D RECTANGULAR ACRYLIC CAPSULE CHAMBER + SIDE 3D GLASS WINDOW  */}
          {/* ================================================================= */}
          <div className="preserve-3d relative h-[196px] sm:h-[208px] w-full">
            {/* Front Cream-Yellow Vintage ABS Frame + Clear Acrylic Box */}
            <div
              className="relative z-10 h-full w-full p-[9px] flex flex-col"
              style={{
                background:
                  "linear-gradient(90deg, #DFD29E 0%, #F2E8BE 12%, #E5D8A5 88%, #C9BC87 100%)",
                boxShadow:
                  "inset 1px 0 1px rgba(255,255,255,0.6), inset -2px 0 3px rgba(0,0,0,0.22)",
              }}
            >
              {/* Recessed Clear Acrylic Front Pane */}
              <div
                className="relative flex-1 w-full overflow-hidden rounded-[2px] border border-black/35"
                style={{
                  background:
                    "linear-gradient(160deg, rgba(32,36,38,0.82) 0%, rgba(18,20,22,0.92) 100%)",
                  boxShadow: "inset 0 6px 18px rgba(0,0,0,0.7)",
                }}
              >
                {/* 3D Capsules Tumbling Behind the Front Acrylic Glass */}
                {FRONT_CHAMBER_CAPSULES.map((cap, idx) => (
                  <motion.div
                    key={cap.id}
                    style={{ left: cap.left, bottom: cap.bottom }}
                    animate={
                      phase === "cranking"
                        ? {
                            x: [0, (idx % 2 === 0 ? 1 : -1) * 20, -12, 16, 0],
                            y: [0, -36 - (idx % 3) * 14, -10, -44, 0],
                            rotate: [cap.rot, cap.rot + 140, cap.rot - 95, cap.rot],
                          }
                        : {
                            x: 0,
                            y: 0,
                            rotate: cap.rot,
                          }
                    }
                    transition={
                      phase === "cranking"
                        ? { duration: 0.46, repeat: Infinity, ease: "easeInOut" }
                        : { duration: 0.25 }
                    }
                    className="absolute"
                  >
                    <RealisticCapsule3D
                      color={cap.color}
                      size={cap.size}
                      rotation={0}
                    />
                  </motion.div>
                ))}

                {/* Authentic Printed Mama-Shop Display Insert Card Taped Inside Upper Glass */}
                <div
                  className="relative z-10 mx-1.5 mt-1.5 rounded-[3px] border border-neutral-400/50 bg-[#F7F3E6] p-2.5 text-[#1B1A18] shadow-[0_6px_14px_rgba(0,0,0,0.55)]"
                >
                  <div className="flex items-center justify-between border-b border-neutral-800/20 pb-1">
                    <span className="font-display text-[10px] font-bold tracking-wider uppercase text-[#B81D1A]">
                      SG MAKAN CAPSULE
                    </span>
                    <span className="rounded-xs bg-[#12A352] px-1.5 py-0.5 font-receipt text-[9px] font-bold text-white">
                      S$1 PLAY
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-baseline justify-between gap-1">
                    <span className="font-display text-xs font-bold leading-tight text-neutral-900">
                      {matchingCount !== null
                        ? `${matchingCount.toLocaleString()} Verified Stores`
                        : "16,720+ SG Eateries"}
                    </span>
                    <span className="font-receipt text-[9px] font-semibold text-neutral-600">
                      {modeInfo.shortLabel}
                    </span>
                  </div>

                  {/* Capsule Tier Reference Grid on Printed Card */}
                  <div className="mt-1.5 grid grid-cols-2 gap-1 pt-1 border-t border-dashed border-neutral-400/60 text-[9px] font-receipt font-semibold text-neutral-800">
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#15A354]" />
                      $ ≤S$12 Hawker
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#1A6FD8]" />
                      $$ S$13–28 Cafe
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#D99B16]" />
                      $$$ S$29+ Dining
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#D92924]" />
                      ★ 4.5+ Top Gem
                    </span>
                  </div>
                </div>

                {/* Refractive Diagonal Acrylic Glass Reflection Streak */}
                <div
                  className="pointer-events-none absolute inset-0 z-20"
                  style={{
                    background:
                      "linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 28%, transparent 32%, transparent 72%, rgba(255,255,255,0.1) 100%)",
                  }}
                />
              </div>
            </div>

            {/* Right 3D Side Acrylic Window Packed with 3D Capsules (extruding -48px into -Z) */}
            <div
              className="absolute top-0 left-full h-full w-[48px] origin-left p-[6px]"
              style={{
                transform: "rotateY(90deg)",
                background:
                  "linear-gradient(180deg, #C8BB88 0%, #AA9D6B 100%)",
              }}
            >
              <div className="relative h-full w-full overflow-hidden border border-black/40 bg-[#17191B]">
                {SIDE_CHAMBER_CAPSULES.map((cap, idx) => (
                  <motion.div
                    key={cap.id}
                    style={{ left: cap.left, bottom: cap.bottom }}
                    animate={
                      phase === "cranking"
                        ? {
                            y: [0, -18, 6, -24, 0],
                            rotate: [cap.rot, cap.rot + 90, cap.rot],
                          }
                        : { y: 0, rotate: cap.rot }
                    }
                    transition={
                      phase === "cranking"
                        ? {
                            duration: 0.44,
                            repeat: Infinity,
                            delay: idx * 0.03,
                          }
                        : { duration: 0.2 }
                    }
                    className="absolute"
                  >
                    <RealisticCapsule3D color={cap.color} size={cap.size} />
                  </motion.div>
                ))}
                {/* Side Acrylic Reflection */}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(110deg, rgba(255,255,255,0.18) 0%, transparent 45%)",
                  }}
                />
              </div>
            </div>
          </div>

          {/* ================================================================= */}
          {/* 3. 3D LOWER YELLOW & KELLY-GREEN BODY + DIE-CAST METAL COIN PLATE */}
          {/* ================================================================= */}
          <div className="preserve-3d relative h-[164px] w-full">
            {/* Front Molded Housing (Yellow Upper Collar + Kelly Green Lower Sides) */}
            <div
              className="preserve-3d relative z-10 h-full w-full flex flex-col"
              style={{
                background:
                  "linear-gradient(180deg, #EAD16B 0%, #DFC358 17%, #14A857 17.5%, #10944B 82%, #0D7D3F 100%)",
                boxShadow:
                  "inset 1px 1px 1px rgba(255,255,255,0.4), inset -2px -3px 6px rgba(0,0,0,0.35)",
              }}
            >
              {/* Molded Yellow Central Column Framing Coin Mechanism & Chute (Exact image_2 geometry!) */}
              <div className="preserve-3d mx-auto mt-[10px] flex w-[86%] flex-1 gap-2.5 pb-2.5">
                {/* LEFT / CENTER: EXTRUDED 3D BRUSHED DIE-CAST ZINC COIN & CRANK PLATE */}
                <div
                  style={{ transform: "translateZ(8px)" }}
                  className="preserve-3d metal-diecast relative flex w-[60%] flex-col items-center justify-between rounded-[4px] border border-neutral-600/80 p-2"
                >
                  {/* 4 Corner Machine Screws */}
                  <span className="absolute top-1 left-1 h-1.5 w-1.5 rounded-full bg-neutral-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]" />
                  <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-neutral-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]" />
                  <span className="absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full bg-neutral-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]" />
                  <span className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-neutral-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]" />

                  {/* Top Chrome Coin Entry Slot Bracket */}
                  <div className="relative flex items-center gap-1.5">
                    <button
                      id="machine-coin-slot-btn"
                      type="button"
                      disabled={phase !== "idle" || coins <= 0}
                      onClick={onInsertCoin}
                      aria-label="Insert 1 dollar coin into slot"
                      className={`metal-chrome relative flex h-6 w-12 items-center justify-center rounded-[3px] border border-neutral-600 transition ${
                        phase === "idle" && coins > 0
                          ? "cursor-pointer ring-2 ring-amber-300/90 hover:brightness-105"
                          : ""
                      }`}
                    >
                      {/* Vertical Coin Slit */}
                      <span className="h-4 w-[3px] rounded-full bg-neutral-950 shadow-[0_0_1px_rgba(255,255,255,0.8)]" />
                      <span className="ml-1.5 font-receipt text-[8px] font-bold text-neutral-800">
                        $1
                      </span>
                    </button>

                    {/* Animated 3D Singapore Golden $1 Coin Sliding Into Chrome Slot */}
                    <AnimatePresence>
                      {phase === "inserting_coin" && (
                        <motion.div
                          key="sg-dollar-coin"
                          initial={{
                            opacity: 0,
                            y: 28,
                            x: -10,
                            scale: 1,
                            rotateY: 0,
                          }}
                          animate={{
                            opacity: [1, 1, 1, 0],
                            y: [24, 0, 0, -2],
                            x: [-8, 0, 0, 0],
                            rotateY: [0, 72, 82, 88],
                            scale: [1, 0.92, 0.78, 0.45],
                          }}
                          transition={{ duration: 0.52, ease: "easeInOut" }}
                          className="pointer-events-none absolute left-1 z-30 flex h-8 w-8 items-center justify-center rounded-full border border-amber-700 font-receipt text-[9px] font-bold text-amber-950 shadow-lg"
                          style={{
                            background:
                              "radial-gradient(circle at 35% 30%, #FFF3A6 0%, #E5B43C 60%, #9E7111 100%)",
                          }}
                        >
                          $1
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Center Machined Dial + Protruding 3D Chrome Rotary Bar Handle */}
                  <div className="preserve-3d relative my-0.5 flex items-center justify-center">
                    <div
                      className={`flex h-16 w-16 items-center justify-center rounded-full border border-neutral-600/80 transition ${
                        phase === "ready_to_crank"
                          ? "ring-2 ring-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.55)]"
                          : ""
                      }`}
                      style={{
                        background:
                          "radial-gradient(circle, #9BA3AB 0%, #BCC3CA 68%, #889098 100%)",
                        boxShadow: "inset 0 3px 6px rgba(0,0,0,0.45)",
                      }}
                    >
                      <motion.button
                        id="machine-crank-handle-btn"
                        type="button"
                        aria-label="Turn 3D chrome gachapon knob 360 degrees"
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
                            : { duration: 1.05, ease: [0.22, 1, 0.36, 1] }
                        }
                        style={{ transform: "translateZ(12px)" }}
                        className={`metal-chrome relative flex h-12 w-12 items-center justify-center rounded-full border border-neutral-500 touch-none ${
                          phase === "ready_to_crank"
                            ? "cursor-grab active:cursor-grabbing"
                            : "cursor-default"
                        }`}
                      >
                        {/* Protruding Horizontal Chrome Grip Bar */}
                        <div className="metal-chrome h-3.5 w-[52px] shrink-0 rounded-[3px] border border-neutral-500 flex items-center justify-between px-1">
                          <span className="h-1.5 w-[1.5px] bg-neutral-600" />
                          <span className="h-1.5 w-1.5 rounded-full bg-neutral-700/60" />
                          <span className="h-1.5 w-[1.5px] bg-neutral-600" />
                        </div>
                      </motion.button>
                    </div>
                  </div>

                  {/* Die-Cast Embossed Instruction Micro-Label */}
                  <span className="font-receipt text-[8px] font-bold tracking-wider uppercase text-neutral-800">
                    {phase === "ready_to_crank"
                      ? "TURN RIGHT 360°"
                      : phase === "cranking"
                      ? "DISPENSING..."
                      : "S$1 · TURN"}
                  </span>
                </div>

                {/* RIGHT / BOTTOM: DEEP RECESSED YELLOW CAPSULE DISPENSER CHUTE */}
                <div
                  className="relative flex w-[40%] flex-col justify-end rounded-[4px] border border-black/40 p-1.5"
                  style={{
                    background:
                      "linear-gradient(180deg, #D9BC4E 0%, #E7CC64 100%)",
                  }}
                >
                  <div className="mb-1 text-center font-receipt text-[8px] font-bold uppercase tracking-wider text-neutral-800/80">
                    OUTLET
                  </div>

                  {/* Deep Dark 3D Chute Cavity */}
                  <div
                    className="relative flex h-[96px] w-full items-center justify-center overflow-visible rounded-[3px] border border-black/60 bg-[#121314]"
                    style={{
                      boxShadow: "inset 0 12px 20px rgba(0,0,0,0.88)",
                    }}
                  >
                    {/* Translucent Swinging Acrylic Chute Flap */}
                    <motion.div
                      animate={
                        phase === "capsule_dropped" || phase === "cracking"
                          ? { rotateX: 55, y: -10, opacity: 0.4 }
                          : { rotateX: 0, y: 0, opacity: 0.85 }
                      }
                      className="pointer-events-none absolute inset-x-1 top-1 h-11 rounded-[2px] border border-white/20 bg-gradient-to-b from-white/25 to-white/5"
                    />

                    {/* Dropped 3D Glossy Capsule Containing Folded Makan Receipt */}
                    <AnimatePresence>
                      {phase === "capsule_dropped" && (
                        <motion.button
                          id="dropped-capsule-btn"
                          key="dropped-3d-capsule"
                          type="button"
                          onClick={onCrackCapsule}
                          initial={{ y: -44, scale: 0.72, opacity: 0 }}
                          animate={{
                            y: [-44, 8, -5, 4],
                            scale: [0.75, 1.04, 0.98, 1],
                            opacity: 1,
                          }}
                          exit={{ scale: 1.2, opacity: 0 }}
                          transition={{ duration: 0.5, ease: "easeOut" }}
                          aria-label="Open capsule to pull out makan receipt"
                          className="relative z-20 cursor-pointer focus:outline-none"
                        >
                          <motion.div
                            animate={{ y: [0, -3, 0], rotate: [-4, 5, -4] }}
                            transition={{
                              duration: 1.2,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                          >
                            <RealisticCapsule3D
                              color={droppedColor}
                              size={52}
                              rotation={8}
                            />
                          </motion.div>
                          <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-amber-300 px-1.5 py-0.5 font-receipt text-[9px] font-bold text-neutral-950 shadow-md">
                            OPEN RECEIPT
                          </span>
                        </motion.button>
                      )}

                      {/* 3D Capsule Shell Split + Unrolling White Thermal Paper Slip */}
                      {phase === "cracking" && (
                        <motion.div
                          key="capsule-split-receipt"
                          className="pointer-events-none relative z-30 flex items-center justify-center"
                        >
                          <motion.div
                            initial={{ y: 0, x: 0, rotate: 0, opacity: 1 }}
                            animate={{ y: -26, x: -16, rotate: -34, opacity: 0 }}
                            transition={{ duration: 0.42 }}
                            className="absolute h-6 w-12 rounded-t-full"
                            style={{
                              background:
                                CAPSULE_PALETTE[droppedColor].topGradient,
                            }}
                          />
                          <motion.div
                            initial={{ scaleY: 0.2, opacity: 0.8 }}
                            animate={{ scaleY: 1.5, y: -8, opacity: 1 }}
                            transition={{ duration: 0.42 }}
                            className="h-12 w-9 rounded-[2px] bg-[#FAF8F2] shadow-lg border border-neutral-300"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 3D Side Panel of Yellow & Kelly-Green Body (extruding -48px into -Z) */}
            <div
              className="absolute top-0 left-full h-full w-[48px] origin-left"
              style={{
                transform: "rotateY(90deg)",
                background:
                  "linear-gradient(180deg, #BBA346 0%, #A68F39 17%, #0A7338 17.5%, #065227 100%)",
                boxShadow: "inset 0 0 12px rgba(0,0,0,0.38)",
              }}
            />
          </div>

          {/* ================================================================= */}
          {/* 4. BLACK HEAVY STEEL RACK TRAY & CURVED TUBULAR STAND LEGS        */}
          {/* ================================================================= */}
          <div className="preserve-3d relative w-full">
            {/* Heavy Black Powder-Coated Base Tray */}
            <div
              className="relative z-10 h-4 w-[103%] -ml-[1.5%] rounded-[3px]"
              style={{
                background:
                  "linear-gradient(180deg, #2D3136 0%, #141618 100%)",
                boxShadow: "0 6px 14px rgba(0,0,0,0.65)",
              }}
            />
            {/* Right 3D Side of Black Steel Base Tray */}
            <div
              className="absolute top-0 left-full h-4 w-[48px] origin-left bg-[#0E1012]"
              style={{ transform: "rotateY(90deg)" }}
            />

            {/* Curved Black Tubular Steel Stand Legs Resting on Concrete HDB Floor */}
            <div className="relative mx-auto flex w-[92%] justify-between px-2">
              {/* Left Front & Rear Steel Pipe Legs */}
              <div className="relative flex gap-2">
                <div
                  className="h-10 w-3 -skew-x-6 rounded-b-full"
                  style={{
                    background:
                      "linear-gradient(90deg, #111315 0%, #484E54 38%, #15171A 100%)",
                    boxShadow: "2px 6px 8px rgba(0,0,0,0.6)",
                  }}
                />
                <div
                  className="h-8 w-2.5 opacity-75 rounded-b-full"
                  style={{
                    background:
                      "linear-gradient(90deg, #0D0E10 0%, #32363B 40%, #0D0E10 100%)",
                  }}
                />
              </div>

              {/* Steel Crossbar */}
              <div
                className="absolute top-3 inset-x-5 h-2 rounded-full"
                style={{
                  background:
                    "linear-gradient(180deg, #3A3F45 0%, #141619 100%)",
                }}
              />

              {/* Right Front & Rear Steel Pipe Legs */}
              <div className="relative flex gap-2">
                <div
                  className="h-8 w-2.5 opacity-75 rounded-b-full"
                  style={{
                    background:
                      "linear-gradient(90deg, #0D0E10 0%, #32363B 40%, #0D0E10 100%)",
                  }}
                />
                <div
                  className="h-10 w-3 skew-x-6 rounded-b-full"
                  style={{
                    background:
                      "linear-gradient(90deg, #111315 0%, #484E54 38%, #15171A 100%)",
                    boxShadow: "-2px 6px 8px rgba(0,0,0,0.6)",
                  }}
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Grounded Ambient-Occlusion Shadow on Concrete HDB Void Deck Floor */}
        <div
          className="-mt-2 h-6 w-[290px] rounded-full blur-md"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0) 75%)",
          }}
        />
      </div>

      {/* ===================================================================== */}
      {/* TACTILE $1 COIN TRAY & ONE-THUMB ACTION TRIGGER                       */}
      {/* ===================================================================== */}
      <div className="mt-2 flex w-full max-w-[320px] flex-col items-center gap-2">
        {/* Session S$1 Coins Bar */}
        <div className="hud-panel flex w-full items-center justify-between rounded-xl px-3 py-1.5">
          <div className="flex items-center gap-2">
            <span className="font-receipt text-[11px] font-medium text-neutral-300">
              S$1 COINS
            </span>
            <div
              className="flex items-center gap-1.5"
              aria-label={`${coins} of 3 coins remaining`}
            >
              {[0, 1, 2].map((idx) => {
                const active = idx < coins;
                return (
                  <span
                    key={idx}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-receipt text-[10px] font-bold transition ${
                      active
                        ? "border border-amber-300 text-amber-950 shadow-[0_2px_6px_rgba(245,158,11,0.45)]"
                        : "border border-dashed border-neutral-600 bg-neutral-900/60 text-neutral-600"
                    }`}
                    style={
                      active
                        ? {
                            background:
                              "radial-gradient(circle at 35% 30%, #FFF2A6 0%, #E0AE34 65%, #9B6F0E 100%)",
                          }
                        : undefined
                    }
                  >
                    $1
                  </span>
                );
              })}
            </div>
          </div>

          {coins === 0 && phase === "idle" ? (
            <button
              id="refill-coins-inline-btn"
              type="button"
              onClick={onRefillCoins}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 font-receipt text-[11px] font-bold text-white hover:bg-emerald-500 transition"
            >
              + Change $3
            </button>
          ) : (
            <span className="font-receipt text-[10px] text-neutral-400">
              {matchingCount !== null
                ? `${matchingCount} in range`
                : "Loading SG..."}
            </span>
          )}
        </div>

        {/* Step-Aware Primary Action Button */}
        <div className="w-full">
          {phase === "idle" && coins > 0 && (
            <button
              id="primary-insert-coin-btn"
              type="button"
              onClick={onInsertCoin}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#F2C94C] to-[#D49B1A] px-5 py-3 font-display text-sm sm:text-base font-bold text-neutral-950 shadow-[0_6px_20px_rgba(212,155,26,0.38)] hover:brightness-105 active:translate-y-0.5 transition cursor-pointer"
            >
              <Coins className="h-4 w-4" />
              Insert S$1 Coin ({coins} left)
            </button>
          )}

          {phase === "idle" && coins === 0 && (
            <button
              id="primary-refill-coins-btn"
              type="button"
              onClick={onRefillCoins}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#17B860] to-[#0E8A45] px-5 py-3 font-display text-sm sm:text-base font-bold text-white shadow-[0_6px_20px_rgba(18,163,82,0.4)] hover:brightness-105 active:translate-y-0.5 transition cursor-pointer"
            >
              <Coins className="h-4 w-4" />
              Get S$3 Coin Change (Free Refill)
            </button>
          )}

          {phase === "inserting_coin" && (
            <button
              type="button"
              disabled
              className="hud-panel flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 font-display text-sm font-semibold text-neutral-300"
            >
              Clink! Coin dropping...
            </button>
          )}

          {phase === "ready_to_crank" && (
            <button
              id="primary-twist-handle-btn"
              type="button"
              onClick={onTriggerCrank}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#19B862] to-[#0F8A46] px-5 py-3 font-display text-sm sm:text-base font-bold text-white shadow-[0_6px_20px_rgba(18,163,82,0.42)] hover:brightness-105 active:translate-y-0.5 transition cursor-pointer"
            >
              <RotateCw className="h-4 w-4" />
              Turn Chrome Knob 360°
            </button>
          )}

          {phase === "cranking" && (
            <button
              type="button"
              disabled
              className="hud-panel flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 font-display text-sm font-semibold text-amber-200"
            >
              <RotateCw className="h-4 w-4 animate-spin" />
              Churning capsules...
            </button>
          )}

          {(phase === "capsule_dropped" || phase === "cracking") && (
            <button
              id="primary-crack-capsule-btn"
              type="button"
              disabled={phase === "cracking"}
              onClick={onCrackCapsule}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FAF8F2] to-[#E5DEC9] px-5 py-3 font-display text-sm sm:text-base font-bold text-neutral-950 shadow-[0_6px_22px_rgba(255,255,255,0.28)] hover:brightness-105 active:translate-y-0.5 transition cursor-pointer"
            >
              <ReceiptText className="h-4 w-4 text-[#B81D1A]" />
              Open Capsule & Pull Receipt
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
