"use client";

import React, { useEffect, useState } from "react";
import { withBasePath } from "@/lib/singapore";

export function VoidDeckScene() {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (window.innerWidth < 768) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setParallax({ x: nx * -10, y: ny * -6 });
    };
    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => window.removeEventListener("pointermove", handleMove);
  }, []);

  const bgUrl = withBasePath("/images/hdb-void-deck.png");

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none bg-[#23201C]"
    >
      {/* Photorealistic 3D Parallax HDB Downstairs Void Deck Layer */}
      <div
        className="absolute -inset-6 transition-transform duration-300 ease-out will-change-transform"
        style={{
          transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.05)`,
          backgroundImage: `url("${bgUrl}")`,
          backgroundSize: "cover",
          backgroundPosition: "center 56%",
          backgroundRepeat: "no-repeat",
        }}
      />

      {/* Realistic Depth-of-Field & Natural Concrete Lighting Balance */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(22, 20, 18, 0.14) 0%, rgba(20, 18, 16, 0.48) 78%, rgba(16, 14, 12, 0.74) 100%)",
        }}
      />

      {/* Overhead HDB Fluorescent Tube Warm-White Ceiling Wash */}
      <div
        className="absolute top-0 inset-x-0 h-32 opacity-50"
        style={{
          background:
            "linear-gradient(180deg, rgba(255, 250, 238, 0.24) 0%, rgba(255, 250, 238, 0) 100%)",
        }}
      />

      {/* Bottom Concrete Screed Floor Grounding Gradient for 3D Steel Stand Shadow */}
      <div
        className="absolute inset-x-0 bottom-0 h-44"
        style={{
          background:
            "linear-gradient(0deg, rgba(20, 18, 16, 0.78) 0%, rgba(28, 25, 22, 0.32) 55%, rgba(28, 25, 22, 0) 100%)",
        }}
      />
    </div>
  );
}
