"use client";

import React from "react";
import { Footprints, Leaf, Moon, Sparkles, Utensils } from "lucide-react";
import { soundEngine } from "@/lib/sound";
import type { BudgetTier, DistanceMode, GachaFilters } from "@/lib/types";

interface FilterBarProps {
  filters: GachaFilters;
  disabled?: boolean;
  onChange: (next: GachaFilters) => void;
}

const BUDGET_OPTIONS: Array<{
  value: BudgetTier;
  label: string;
  hint: string;
  activeBg: string;
}> = [
  { value: "any", label: "Any", hint: "All tiers", activeBg: "bg-[#FFD6BA]" },
  { value: "$", label: "$", hint: "Hawker", activeBg: "bg-[#C8F2E0]" },
  { value: "$$", label: "$$", hint: "Cafe/Casual", activeBg: "bg-[#CDE7FF]" },
  { value: "$$$", label: "$$$", hint: "Treat", activeBg: "bg-[#FFF1A8]" },
];

export function FilterBar({ filters, disabled, onChange }: FilterBarProps) {
  const setDistance = (distanceMode: DistanceMode) => {
    if (disabled) return;
    soundEngine.playUiTap();
    onChange({ ...filters, distanceMode });
  };

  const setBudget = (budget: BudgetTier) => {
    if (disabled) return;
    soundEngine.playUiTap();
    onChange({ ...filters, budget });
  };

  const toggleFlag = (key: "halal" | "vegetarian" | "supper") => {
    if (disabled) return;
    soundEngine.playUiTap();
    onChange({ ...filters, [key]: !filters[key] });
  };

  return (
    <section
      aria-label="Pre-spin Singapore food filters"
      className="ink-card w-full max-w-md rounded-2xl bg-[#FFFDF8]/95 px-2.5 sm:px-3.5 py-2.5 space-y-2"
    >
      {/* Row 1: Walking Distance + Budget fitted cleanly on one row */}
      <div className="flex items-center justify-between gap-1.5">
        {/* Distance Toggle */}
        <div
          role="group"
          aria-label="Walking distance"
          className="inline-flex rounded-xl border-2 border-[#3D3535] bg-[#FFF2DF] p-0.5"
        >
          <button
            id="filter-distance-lazy"
            type="button"
            disabled={disabled}
            onClick={() => setDistance("lazy")}
            className={`flex items-center gap-1 rounded-[9px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold transition ${
              filters.distanceMode === "lazy"
                ? "bg-[#C8F2E0] text-[#3D3535] border border-[#3D3535] shadow-[0_1.5px_0_#3D3535]"
                : "text-[#3D3535]/70 hover:text-[#3D3535]"
            }`}
            title="Around 800m (~10 min walk)"
          >
            <Footprints className="h-3 w-3 shrink-0" />
            <span>Lazy Walk</span>
          </button>

          <button
            id="filter-distance-willing"
            type="button"
            disabled={disabled}
            onClick={() => setDistance("willing")}
            className={`flex items-center gap-1 rounded-[9px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold transition ${
              filters.distanceMode === "willing"
                ? "bg-[#CDE7FF] text-[#3D3535] border border-[#3D3535] shadow-[0_1.5px_0_#3D3535]"
                : "text-[#3D3535]/70 hover:text-[#3D3535]"
            }`}
            title="1.5 to 2 km (~20 min walk)"
          >
            <span>Willing to Walk</span>
          </button>
        </div>

        {/* Budget Pills */}
        <div
          role="group"
          aria-label="Budget tier"
          className="inline-flex items-center rounded-xl border-2 border-[#3D3535] bg-[#FFF2DF] p-0.5"
        >
          {BUDGET_OPTIONS.map((opt) => {
            const active = filters.budget === opt.value;
            return (
              <button
                key={opt.value}
                id={`filter-budget-${opt.value === "any" ? "any" : opt.value.length}`}
                type="button"
                disabled={disabled}
                onClick={() => setBudget(opt.value)}
                title={opt.hint}
                className={`rounded-[9px] px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold transition ${
                  active
                    ? `${opt.activeBg} text-[#3D3535] border border-[#3D3535] shadow-[0_1.5px_0_#3D3535]`
                    : "text-[#3D3535]/70 hover:text-[#3D3535]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Dietary & Supper Mode Pills fitted cleanly on one row */}
      <div className="flex items-center justify-between sm:justify-start gap-1.5">
        <button
          id="filter-halal-btn"
          type="button"
          disabled={disabled}
          aria-pressed={filters.halal}
          onClick={() => toggleFlag("halal")}
          className={`ink-pill inline-flex flex-1 sm:flex-none items-center justify-center gap-1 rounded-full px-2.5 py-1 text-[11px] sm:text-xs font-bold ${
            filters.halal
              ? "bg-[#C8F2E0] text-[#3D3535]"
              : "bg-white text-[#3D3535]/80"
          }`}
        >
          <Utensils className="h-3 w-3 shrink-0" />
          <span>Halal-friendly</span>
        </button>

        <button
          id="filter-vegetarian-btn"
          type="button"
          disabled={disabled}
          aria-pressed={filters.vegetarian}
          onClick={() => toggleFlag("vegetarian")}
          className={`ink-pill inline-flex flex-1 sm:flex-none items-center justify-center gap-1 rounded-full px-2.5 py-1 text-[11px] sm:text-xs font-bold ${
            filters.vegetarian
              ? "bg-[#C8F2E0] text-[#3D3535]"
              : "bg-white text-[#3D3535]/80"
          }`}
        >
          <Leaf className="h-3 w-3 shrink-0" />
          <span>Vegetarian</span>
        </button>

        <button
          id="filter-supper-btn"
          type="button"
          disabled={disabled}
          aria-pressed={filters.supper}
          onClick={() => toggleFlag("supper")}
          className={`ink-pill inline-flex flex-1 sm:flex-none items-center justify-center gap-1 rounded-full px-2.5 py-1 text-[11px] sm:text-xs font-bold ${
            filters.supper
              ? "bg-[#FFF1A8] text-[#3D3535]"
              : "bg-white text-[#3D3535]/80"
          }`}
        >
          <Moon className="h-3 w-3 shrink-0" />
          <span>Supper Mode</span>
          {filters.supper && <Sparkles className="h-3 w-3 shrink-0" />}
        </button>
      </div>
    </section>
  );
}
