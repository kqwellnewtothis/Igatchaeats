"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Building2, CheckCircle2, Loader2, X } from "lucide-react";
import { lookupExactPostalCode } from "@/lib/sgDatasetClient";
import { soundEngine } from "@/lib/sound";
import type { UserLocation } from "@/lib/types";

interface LocationModalProps {
  isOpen: boolean;
  currentLocation: UserLocation | null;
  onSelectLocation: (loc: UserLocation) => void;
  onClose?: () => void;
}

const SAMPLE_POSTALS = [
  { code: "462208", hint: "Bedok" },
  { code: "069184", hint: "Maxwell" },
  { code: "556083", hint: "Serangoon" },
  { code: "238839", hint: "Orchard" },
];

export function LocationModal({
  isOpen,
  currentLocation,
  onSelectLocation,
  onClose,
}: LocationModalProps) {
  const [postalInput, setPostalInput] = useState(
    currentLocation?.postal || ""
  );
  const [previewLoc, setPreviewLoc] = useState<UserLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && currentLocation?.postal) {
      const postal = currentLocation.postal;
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled) setPostalInput(postal);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [isOpen, currentLocation]);

  // Live instant OneMap building preview as soon as 6 digits are typed
  useEffect(() => {
    const clean = postalInput.replace(/\D/g, "");
    let cancelled = false;

    if (clean.length !== 6) {
      queueMicrotask(() => {
        if (cancelled) return;
        setPreviewLoc(null);
        setErrorMsg(null);
      });
      return () => {
        cancelled = true;
      };
    }

    queueMicrotask(() => {
      if (cancelled) return;
      setLoading(true);
      setErrorMsg(null);
    });

    lookupExactPostalCode(clean)
      .then((loc) => {
        if (!cancelled) {
          setPreviewLoc(loc);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPreviewLoc(null);
          setLoading(false);
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Postal code not found in Singapore OneMap directory."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [postalInput]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = postalInput.replace(/\D/g, "");
    if (clean.length !== 6) {
      setErrorMsg("Enter a 6-digit Singapore postal code (e.g. 462208).");
      return;
    }

    soundEngine.playUiTap();
    if (previewLoc && previewLoc.postal === clean) {
      onSelectLocation(previewLoc);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const resolved = await lookupExactPostalCode(clean);
      onSelectLocation(resolved);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Postal code not found in Singapore."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="postal-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            if (currentLocation && onClose) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-4"
        >
          <motion.div
            id="postal-entry-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="postal-modal-heading"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#1B1917] p-6 text-[#F5F2EB] shadow-2xl"
          >
            {currentLocation && onClose && (
              <button
                id="close-postal-modal-btn"
                type="button"
                onClick={() => {
                  soundEngine.playUiTap();
                  onClose();
                }}
                aria-label="Close postal code dialog"
                className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-neutral-300 hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            <div className="space-y-1.5">
              <p className="font-receipt text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
                SINGAPORE POSTAL DIRECTORY · 121,360 BUILDINGS
              </p>
              <h2
                id="postal-modal-heading"
                className="font-display text-2xl font-bold tracking-tight text-white"
              >
                Where are you starting from?
              </h2>
              <p className="text-xs text-neutral-400">
                Key in your 6-digit Singapore postal code for exact building-to-store distances.
              </p>
            </div>

            <form onSubmit={handleConfirm} className="mt-5 space-y-3">
              <div className="relative flex items-center">
                <Building2 className="pointer-events-none absolute left-3.5 h-5 w-5 text-neutral-400" />
                <input
                  id="sg-postal-input"
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  maxLength={6}
                  value={postalInput}
                  onChange={(e) =>
                    setPostalInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="6-digit postal code (e.g. 462208)"
                  className="w-full rounded-xl border border-white/18 bg-black/55 pl-11 pr-14 py-3.5 font-receipt text-lg font-bold tracking-widest text-white placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-neutral-500 focus:border-emerald-400 focus:outline-none"
                />

                <button
                  id="submit-postal-btn"
                  type="submit"
                  disabled={loading || postalInput.replace(/\D/g, "").length !== 6}
                  aria-label="Confirm Singapore postal code"
                  className="absolute right-2 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#14A353] text-white hover:bg-[#17B85E] disabled:opacity-35 transition cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-5 w-5" />
                  )}
                </button>
              </div>

              {/* Instant Live OneMap Building Preview */}
              {previewLoc && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/35 p-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-white truncate">
                        {previewLoc.label}
                      </p>
                      <p className="font-receipt text-[11px] text-emerald-200/80 truncate">
                        {previewLoc.sublabel}
                      </p>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 font-display text-xs font-bold text-neutral-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    Start
                  </button>
                </motion.div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-200">
                  {errorMsg}
                </div>
              )}
            </form>

            {/* Quick Sample Postal Chips */}
            <div className="mt-4 pt-3 border-t border-white/10">
              <span className="block font-receipt text-[10px] uppercase tracking-wider text-neutral-500 mb-2">
                Quick Try Postal Codes
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_POSTALS.map((sp) => (
                  <button
                    key={sp.code}
                    id={`sample-postal-${sp.code}`}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTap();
                      setPostalInput(sp.code);
                    }}
                    className="rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 font-receipt text-[11px] text-neutral-300 hover:border-emerald-400/50 hover:text-white transition cursor-pointer"
                  >
                    {sp.code}{" "}
                    <span className="text-neutral-500">· {sp.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
