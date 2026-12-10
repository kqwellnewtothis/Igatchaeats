"use client";

import React from "react";
import {
  Bus,
  CarTaxiFront,
  Clock,
  Footprints,
  Leaf,
  Moon,
  Store,
  Utensils,
  Wind,
} from "lucide-react";
import { TRANSPORT_MODE_SPEC } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";
import type {
  BudgetTier,
  GachaFilters,
  TransportMode,
  VenueSetting,
} from "@/lib/types";

interface FilterBarProps {
  filters: GachaFilters;
  matchingCount: number | null;
  disabled?: boolean;
  onChange: (next: GachaFilters) => void;
}

const TRANSPORT_OPTIONS: Array<{
  mode: TransportMode;
  label: string;
  sub: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { mode: "walk_near", label: "Walk Near", sub: "≤550m", Icon: Footprints },
  { mode: "walk_1km", label: "1 km Walk", sub: "≤1.0km", Icon: Footprints },
  { mode: "bus", label: "Bus / MRT", sub: "1–3km", Icon: Bus },
  { mode: "taxi", label: "Taxi / Grab", sub: "2–8km", Icon: CarTaxiFront },
];

const BUDGET_OPTIONS: Array<{
  value: BudgetTier;
  label: string;
  range: string;
}> = [
  { value: "any", label: "Any S$", range: "All prices" },
  { value: "$", label: "$", range: "≤S$12" },
  { value: "$$", label: "$$", range: "S$13–28" },
  { value: "$$$", label: "$$$", range: "S$29+" },
];

const SETTING_OPTIONS: Array<{
  value: VenueSetting;
  label: string;
  Icon?: React.ComponentType<{ className?: string }>;
}> = [
  { value: "any", label: "All Venues" },
  { value: "hawker", label: "Hawker/Kopi", Icon: Store },
  { value: "aircon", label: "Air-Con", Icon: Wind },
];

export function FilterBar({
  filters,
  matchingCount,
  disabled,
  onChange,
}: FilterBarProps) {
  const update = (patch: Partial<GachaFilters>) => {
    if (disabled) return;
    soundEngine.playUiTap();
    onChange({ ...filters, ...patch });
  };

  return (
    <section
      aria-label="Singapore travel mode, price tag, and dietary filters"
      className="hud-panel w-full max-w-md rounded-2xl p-2.5 sm:p-3 space-y-2"
    >
      {/* Row 1: Tangible Transport / Distance Modes */}
      <div className="space-y-1">
        <div className="flex items-center justify-between px-0.5 text-[10px] font-receipt text-neutral-400">
          <span>HOW YOU&apos;RE TRAVELLING</span>
          <span className="text-emerald-400 font-semibold">
            {TRANSPORT_MODE_SPEC[filters.transportMode].subtitle}
          </span>
        </div>

        <div
          role="group"
          aria-label="Transport and distance mode"
          className="grid grid-cols-4 gap-1 rounded-xl bg-black/40 p-1 border border-white/10"
        >
          {TRANSPORT_OPTIONS.map(({ mode, label, sub, Icon }) => {
            const active = filters.transportMode === mode;
            return (
              <button
                key={mode}
                id={`filter-transport-${mode}`}
                type="button"
                disabled={disabled}
                onClick={() => update({ transportMode: mode })}
                className={`flex flex-col items-center justify-center rounded-lg px-1.5 py-1.5 text-center transition cursor-pointer ${
                  active
                    ? "bg-[#14A353] text-white shadow-[0_2px_8px_rgba(20,163,83,0.45)]"
                    : "text-neutral-300 hover:bg-white/8 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-1">
                  <Icon className="h-3 w-3 shrink-0" />
                  <span className="text-[11px] font-bold leading-none">
                    {label}
                  </span>
                </div>
                <span
                  className={`mt-0.5 font-receipt text-[9px] leading-none ${
                    active ? "text-emerald-100" : "text-neutral-400"
                  }`}
                >
                  {sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Price Tag per Pax (S$) + Venue Setting */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5">
        {/* Price Tags */}
        <div
          role="group"
          aria-label="Price per pax in Singapore dollars"
          className="flex flex-1 items-center rounded-xl bg-black/40 p-0.5 border border-white/10"
        >
          {BUDGET_OPTIONS.map((opt) => {
            const active = filters.budget === opt.value;
            return (
              <button
                key={opt.value}
                id={`filter-budget-${
                  opt.value === "any" ? "any" : opt.value.length
                }`}
                type="button"
                disabled={disabled}
                title={opt.range}
                onClick={() => update({ budget: opt.value })}
                className={`flex-1 rounded-lg px-2 py-1 text-center font-receipt text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? "bg-amber-400 text-neutral-950 shadow-xs"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Hawker vs Air-Con Setting */}
        <div
          role="group"
          aria-label="Venue setting"
          className="flex items-center rounded-xl bg-black/40 p-0.5 border border-white/10"
        >
          {SETTING_OPTIONS.map(({ value, label, Icon }) => {
            const active = filters.setting === value;
            return (
              <button
                key={value}
                id={`filter-setting-${value}`}
                type="button"
                disabled={disabled}
                onClick={() => update({ setting: value })}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? "bg-neutral-200 text-neutral-950"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                {Icon && <Icon className="h-3 w-3" />}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Live Hours, Dietary & Supper Needs + Exact Match Count */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            id="filter-open-now-btn"
            type="button"
            disabled={disabled}
            aria-pressed={filters.openNowOnly}
            onClick={() => update({ openNowOnly: !filters.openNowOnly })}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
              filters.openNowOnly
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                : "border-white/12 bg-black/30 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            <Clock className="h-3 w-3" />
            Open Now
          </button>

          <button
            id="filter-halal-btn"
            type="button"
            disabled={disabled}
            aria-pressed={filters.halal}
            onClick={() => update({ halal: !filters.halal })}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
              filters.halal
                ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-100"
                : "border-white/12 bg-black/30 text-neutral-300 hover:text-white"
            }`}
          >
            <Utensils className="h-3 w-3" />
            Halal
          </button>

          <button
            id="filter-vegetarian-btn"
            type="button"
            disabled={disabled}
            aria-pressed={filters.vegetarian}
            onClick={() => update({ vegetarian: !filters.vegetarian })}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
              filters.vegetarian
                ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-100"
                : "border-white/12 bg-black/30 text-neutral-300 hover:text-white"
            }`}
          >
            <Leaf className="h-3 w-3" />
            Veg
          </button>

          <button
            id="filter-supper-btn"
            type="button"
            disabled={disabled}
            aria-pressed={filters.supper}
            onClick={() => update({ supper: !filters.supper })}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
              filters.supper
                ? "border-amber-400/60 bg-amber-500/25 text-amber-100"
                : "border-white/12 bg-black/30 text-neutral-300 hover:text-white"
            }`}
          >
            <Moon className="h-3 w-3" />
            Supper
          </button>
        </div>

        {matchingCount !== null && (
          <span
            id="live-matching-eateries-count"
            className={`font-receipt text-[10px] font-bold px-1.5 py-0.5 rounded ${
              matchingCount > 0
                ? "text-emerald-300 bg-emerald-950/60 border border-emerald-500/30"
                : "text-amber-300 bg-amber-950/60 border border-amber-500/30"
            }`}
          >
            {matchingCount} {matchingCount === 1 ? "spot" : "spots"}
          </span>
        )}
      </div>
    </section>
  );
}
