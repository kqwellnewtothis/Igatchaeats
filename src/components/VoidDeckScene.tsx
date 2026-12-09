"use client";

import React from "react";

export function VoidDeckScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Warm Singapore Daylight Courtyard Wash */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #FFFDF8 0%, #FFF9F0 52%, #FAF0E2 74%, #F5EADE 100%)",
        }}
      />

      {/* Diagonal Afternoon Sunbeams Filtering In From Open Void Deck Sides */}
      <div
        className="absolute -top-16 -left-24 h-[72vh] w-[55vw] rotate-12 opacity-35"
        style={{
          background:
            "linear-gradient(135deg, rgba(255, 241, 168, 0.7) 0%, rgba(255, 241, 168, 0) 68%)",
        }}
      />
      <div
        className="absolute top-10 -right-20 h-[65vh] w-[48vw] -rotate-12 opacity-30"
        style={{
          background:
            "linear-gradient(225deg, rgba(205, 231, 255, 0.55) 0%, rgba(255, 241, 168, 0.25) 45%, rgba(255, 249, 240, 0) 75%)",
        }}
      />

      {/* Distant Outdoor Tropical Greenery Silhouettes Beyond Void Deck Archways */}
      <svg
        className="absolute bottom-[22%] left-0 w-full h-44 opacity-35"
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
      >
        <path
          d="M0,200 L0,130 Q60,95 125,128 Q185,85 255,132 Q320,105 380,145 L380,200 Z"
          fill="#C8F2E0"
        />
        <path
          d="M1060,200 L1060,140 Q1130,92 1200,132 Q1275,80 1350,125 Q1400,102 1440,130 L1440,200 Z"
          fill="#C8F2E0"
        />
        {/* Tiny Bougainvillea Pastel Blossoms */}
        <circle cx="135" cy="122" r="6" fill="#FFD4E2" />
        <circle cx="155" cy="115" r="5" fill="#FFD6BA" />
        <circle cx="220" cy="118" r="6" fill="#FFD4E2" />
        <circle cx="1225" cy="118" r="6" fill="#FFD4E2" />
        <circle cx="1295" cy="110" r="5" fill="#FFD6BA" />
      </svg>

      {/* Top HDB Void Deck Ceiling Soffit Beam */}
      <div className="absolute top-0 inset-x-0 h-5 bg-[#F4E8D8] border-b-2 border-[#3D3535]/20" />

      {/* Left HDB Structural Pillar (visible prominently on tablet/desktop, subtle edge trim on mobile) */}
      <div className="hidden sm:flex absolute top-5 bottom-[22%] left-3 md:left-8 lg:left-14 w-16 md:w-24 lg:w-28 flex-col justify-between border-x-2 border-[#3D3535]/25 bg-[#FFF6EA]">
        {/* Upper Cream Pillar Wall with Mounted Noticeboard Easter Egg */}
        <div className="pt-16 px-1.5 md:px-2.5 flex flex-col items-center">
          {/* Community Noticeboard Easter Egg */}
          <div className="w-full rounded-md border-[1.8px] border-[#3D3535]/35 bg-[#FFFDF8] p-1.5 shadow-[0_2px_0_rgba(61,53,53,0.16)]">
            <div className="h-2 rounded-xs bg-[#C8F2E0] border border-[#3D3535]/25 mb-1" />
            <div className="grid grid-cols-2 gap-1">
              <div className="h-4 rounded-[2px] bg-[#FFD6BA]/75 border border-[#3D3535]/20" />
              <div className="h-4 rounded-[2px] bg-[#CDE7FF]/80 border border-[#3D3535]/20" />
              <div className="h-3.5 rounded-[2px] bg-[#FFF1A8]/85 border border-[#3D3535]/20 col-span-2" />
            </div>
          </div>
        </div>

        {/* Classic Half-Height Pastel Peach HDB Dado Paint Band */}
        <div className="h-[42%] w-full border-t-2 border-[#3D3535]/25 bg-[#FFD6BA]/45" />
      </div>

      {/* Right HDB Structural Pillar */}
      <div className="hidden sm:flex absolute top-5 bottom-[22%] right-3 md:right-8 lg:right-14 w-16 md:w-24 lg:w-28 flex-col justify-between border-x-2 border-[#3D3535]/25 bg-[#FFF6EA]">
        {/* Authentic Blue & White HDB Block Number Plate Mounted on Right Pillar */}
        <div className="pt-16 px-1.5 md:px-2 flex justify-center">
          <div className="w-full rounded-md border-[1.8px] border-[#3D3535]/40 bg-[#CDE7FF]/85 px-1 py-1.5 text-center shadow-[0_2px_0_rgba(61,53,53,0.16)]">
            <div className="font-mono-code text-[9px] md:text-[10px] font-bold tracking-tight text-[#3D3535]/80 leading-none">
              BLK 888
            </div>
            <div className="mt-0.5 text-[7px] md:text-[8px] font-semibold text-[#3D3535]/65 leading-tight truncate">
              MAKAN AVE
            </div>
          </div>
        </div>

        {/* Classic Half-Height Pastel Peach HDB Dado Paint Band */}
        <div className="h-[42%] w-full border-t-2 border-[#3D3535]/25 bg-[#FFD6BA]/45" />
      </div>

      {/* Background Void Deck Easter Egg Left: Minimalist Stone Chess Table & Round Stools */}
      <svg
        className="hidden md:block absolute bottom-[21.5%] left-32 lg:left-48 w-36 lg:w-44 h-24 opacity-45"
        viewBox="0 0 180 110"
        fill="none"
      >
        {/* Left Concrete Stool */}
        <rect
          x="14"
          y="66"
          width="26"
          height="10"
          rx="4"
          fill="#FFF1A8"
          stroke="#3D3535"
          strokeWidth="2.2"
        />
        <rect
          x="20"
          y="76"
          width="14"
          height="26"
          rx="2"
          fill="#EFE3D3"
          stroke="#3D3535"
          strokeWidth="2.2"
        />

        {/* Center Tiled Stone Chess Table */}
        <rect
          x="50"
          y="46"
          width="80"
          height="12"
          rx="5"
          fill="#FFD6BA"
          stroke="#3D3535"
          strokeWidth="2.4"
        />
        {/* Tiny Checkerboard Detail on Tabletop */}
        <rect x="72" y="43" width="36" height="3.5" rx="1" fill="#3D3535" opacity="0.45" />
        <path
          d="M76 58 L70 102 L110 102 L104 58 Z"
          fill="#EFE3D3"
          stroke="#3D3535"
          strokeWidth="2.4"
        />

        {/* Right Concrete Stool */}
        <rect
          x="140"
          y="66"
          width="26"
          height="10"
          rx="4"
          fill="#C8F2E0"
          stroke="#3D3535"
          strokeWidth="2.2"
        />
        <rect
          x="146"
          y="76"
          width="14"
          height="26"
          rx="2"
          fill="#EFE3D3"
          stroke="#3D3535"
          strokeWidth="2.2"
        />
      </svg>

      {/* Background Void Deck Easter Egg Right: HDB Void Deck Letterbox Nest & Mama Shop Awning Touch */}
      <svg
        className="hidden md:block absolute bottom-[21.5%] right-32 lg:right-48 w-36 lg:w-44 h-28 opacity-45"
        viewBox="0 0 180 130"
        fill="none"
      >
        {/* Pastel Striped Mama Shop / Void Deck Corner Awning */}
        <path
          d="M16 28 L164 28 L172 48 L8 48 Z"
          fill="#CDE7FF"
          stroke="#3D3535"
          strokeWidth="2.2"
        />
        <path d="M44 28 L41 48 M76 28 L75 48 M108 28 L109 48 M140 28 L143 48" stroke="#3D3535" strokeWidth="2" />
        {/* Void Deck Letterbox Grid Cabinet */}
        <rect
          x="24"
          y="54"
          width="132"
          height="56"
          rx="4"
          fill="#FFF9F0"
          stroke="#3D3535"
          strokeWidth="2.4"
        />
        {/* 3x4 Tiny Letterbox Slots */}
        {[0, 1, 2, 3].map((col) =>
          [0, 1, 2].map((row) => (
            <rect
              key={`${col}-${row}`}
              x={32 + col * 30}
              y={61 + row * 15}
              width="24"
              height="11"
              rx="1.5"
              fill={row === 1 && col === 2 ? "#FFD6BA" : "#EFE5D8"}
              stroke="#3D3535"
              strokeWidth="1.5"
            />
          ))
        )}
        {/* Cabinet Legs */}
        <line x1="38" y1="110" x2="38" y2="124" stroke="#3D3535" strokeWidth="2.8" />
        <line x1="142" y1="110" x2="142" y2="124" stroke="#3D3535" strokeWidth="2.8" />
      </svg>

      {/* Terrazzo / Mosaic Tiled HDB Void Deck Floor */}
      <div className="absolute inset-x-0 bottom-0 h-[22%] void-deck-tiles border-t-[2.5px] border-[#3D3535]/30">
        {/* Warm Sun Patch on the Floor */}
        <div
          className="mx-auto mt-3 h-16 w-[82%] max-w-xl rounded-full opacity-55 blur-md"
          style={{
            background:
              "radial-gradient(circle, rgba(255, 241, 168, 0.8) 0%, rgba(255, 249, 240, 0) 75%)",
          }}
        />
      </div>
    </div>
  );
}
