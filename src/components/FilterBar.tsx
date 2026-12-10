"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bus,
  CarTaxiFront,
  Clock,
  Footprints,
  Leaf,
  Moon,
  ShieldAlert,
  Store,
  Utensils,
  Wind,
  X,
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
  isOpen: boolean;
  filters: GachaFilters;
  matchingCount: number | null;
  excludedWalkableChainsCount: number;
  disabled?: boolean;
  onChange: (next: GachaFilters) => void;
  onClose: () => void;
}

const TRANSPORT_OPTIONS: Array<{
  mode: TransportMode;
  label: string;
  sub: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { mode: "walk_near", label: "Walk Near", sub: "≤550m", Icon: Footprints },
  { mode: "walk_1km", label: "1 km Walk", sub: "≤1.0km", Icon: Footprints },
  { mode: "bus", label: "Bus / MRT", sub: "1.1–3.2km", Icon: Bus },
  { mode: "taxi", label: "Car / Taxi", sub: "1.8–8.0km", Icon: CarTaxiFront },
];

const BUDGET_OPTIONS: Array<{
  value: BudgetTier;
  label: string;
  range: string;
}> = [
  { value: "any", label: "Any S$", range: "All budgets" },
  { value: "$", label: "$", range: "≤S$12/pax" },
  { value: "$$", label: "$$", range: "S$13–28/pax" },
  { value: "$$$", label: "$$$", range: "S$29+/pax" },
];

const SETTING_OPTIONS: Array<{
  value: VenueSetting;
  label: string;
  Icon?: React.ComponentType<{ className?: string }>;
}> = [
  { value: "any", label: "All Venues" },
  { value: "hawker", label: "Hawker / Kopi", Icon: Store },
  { value: "aircon", label: "Air-Con", Icon: Wind },
];

export function FilterBar({
  isOpen,
  filters,
  matchingCount,
  excludedWalkableChainsCount,
  disabled,
  onChange,
  onClose,
}: FilterBarProps) {
  const update = (patch: Partial<GachaFilters>) => {
    if (disabled) return;
    soundEngine.playUiTap();
    onChange({ ...filters, ...patch });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="filters-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-40 flex items-start justify-center bg-black/55 backdrop-blur-xs px-3 pt-16 sm:pt-20"
        >
          <motion.section
            id="filters-drawer-panel"
            aria-label="Singapore travel mode, price tag, and dietary filters"
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="hud-panel w-full max-w-md rounded-2xl p-4 space-y-3.5 text-white"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <h2 className="font-display text-sm font-bold text-white">
                  Roll Preferences
                </h2>
                <p className="font-receipt text-[10px] text-emerald-400">
                  {matchingCount !== null
                    ? `${matchingCount} verified eateries match`
                    : "Calculating..."}
                </p>
              </div>
              <button
                id="close-filters-btn"
                type="button"
                onClick={onClose}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/8 text-neutral-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 1. Transport & Strict Distance Ring */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-receipt text-neutral-400">
                <span>HOW FAR / GETTING THERE</span>
                <span className="text-neutral-300">
                  {TRANSPORT_MODE_SPEC[filters.transportMode].shortLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {TRANSPORT_OPTIONS.map(({ mode, label, sub, Icon }) => {
                  const active = filters.transportMode === mode;
                  return (
                    <button
                      key={mode}
                      id={`filter-transport-${mode}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => update({ transportMode: mode })}
                      className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition cursor-pointer ${
                        active
                          ? "border-emerald-400 bg-[#14A353] text-white shadow-md"
                          : "border-white/10 bg-black/40 text-neutral-300 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="text-xs font-bold">{label}</span>
                      </div>
                      <span
                        className={`mt-0.5 font-receipt text-[10px] ${
                          active ? "text-emerald-100" : "text-neutral-400"
                        }`}
                      >
                        {sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(filters.transportMode === "bus" ||
                filters.transportMode === "taxi") && (
                <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-950/35 px-2.5 py-1.5 text-[10px] font-receipt text-emerald-200">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>
                    Smart chain filter active: {excludedWalkableChainsCount}{" "}
                    distant branches hidden because a closer/walkable outlet
                    already exists near your postal code.
                  </span>
                </div>
              )}
            </div>

            {/* 2. Spend / Price per Pax */}
            <div className="space-y-1.5">
              <span className="block font-receipt text-[10px] text-neutral-400">
                SPEND PER PERSON (SGD)
              </span>
              <div className="grid grid-cols-4 gap-1.5">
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
                      onClick={() => update({ budget: opt.value })}
                      className={`flex flex-col items-center rounded-xl border px-2 py-1.5 transition cursor-pointer ${
                        active
                          ? "border-amber-300 bg-amber-400 text-neutral-950 font-bold"
                          : "border-white/10 bg-black/40 text-neutral-300 hover:bg-white/10"
                      }`}
                    >
                      <span className="font-receipt text-xs font-bold">
                        {opt.label}
                      </span>
                      <span
                        className={`text-[9px] ${
                          active ? "text-neutral-800" : "text-neutral-500"
                        }`}
                      >
                        {opt.range}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Venue Setting & Dietary */}
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {SETTING_OPTIONS.map(({ value, label, Icon }) => {
                  const active = filters.setting === value;
                  return (
                    <button
                      key={value}
                      id={`filter-setting-${value}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => update({ setting: value })}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "border-white bg-neutral-100 text-neutral-950"
                          : "border-white/10 bg-black/40 text-neutral-300 hover:bg-white/10"
                      }`}
                    >
                      {Icon && <Icon className="h-3.5 w-3.5" />}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <button
                  id="filter-open-now-btn"
                  type="button"
                  disabled={disabled}
                  aria-pressed={filters.openNowOnly}
                  onClick={() => update({ openNowOnly: !filters.openNowOnly })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    filters.openNowOnly
                      ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-100"
                      : "border-white/12 bg-black/35 text-neutral-400"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  Open Now (SGT)
                </button>

                <button
                  id="filter-halal-btn"
                  type="button"
                  disabled={disabled}
                  aria-pressed={filters.halal}
                  onClick={() => update({ halal: !filters.halal })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    filters.halal
                      ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-100"
                      : "border-white/12 bg-black/35 text-neutral-300"
                  }`}
                >
                  <Utensils className="h-3.5 w-3.5" />
                  Halal
                </button>

                <button
                  id="filter-vegetarian-btn"
                  type="button"
                  disabled={disabled}
                  aria-pressed={filters.vegetarian}
                  onClick={() => update({ vegetarian: !filters.vegetarian })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    filters.vegetarian
                      ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-100"
                      : "border-white/12 bg-black/35 text-neutral-300"
                  }`}
                >
                  <Leaf className="h-3.5 w-3.5" />
                  Vegetarian
                </button>

                <button
                  id="filter-supper-btn"
                  type="button"
                  disabled={disabled}
                  aria-pressed={filters.supper}
                  onClick={() => update({ supper: !filters.supper })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    filters.supper
                      ? "border-amber-400/60 bg-amber-500/25 text-amber-100"
                      : "border-white/12 bg-black/35 text-neutral-300"
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  Supper
                </button>
              </div>
            </div>

            <button
              id="apply-filters-done-btn"
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#14A353] py-2.5 font-display text-sm font-bold text-white hover:bg-[#17B85E] transition cursor-pointer"
            >
              Done ({matchingCount ?? 0} spots ready)
            </button>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
