"use client";

import { useEffect, useState } from "react";
import type { CardData } from "@/data/resume";
import { HoloCard } from "./HoloCard";
import { TYPE_COLORS } from "./TypeIcon";

export function CardCollection({
  cards,
  layout = "grid",
}: {
  cards: CardData[];
  layout?: "grid" | "fan" | "single";
}) {
  const [open, setOpen] = useState<CardData | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      {layout === "fan" ? (
        <div className="relative mx-auto h-[400px] w-full max-w-[420px] sm:h-[460px]">
          {cards.map((card, i) => {
            const mid = (cards.length - 1) / 2;
            const off = i - mid;
            return (
              <div
                key={card.id}
                className="absolute top-4 left-1/2 w-[230px] transition-[z-index] hover:z-30 sm:w-[270px]"
                style={{ transform: `translateX(calc(-50% + ${off} * clamp(44px, 13vw, 72px))) translateY(${Math.abs(off) * 18}px)`, zIndex: 10 + i }}
              >
                <HoloCard card={card} onOpen={setOpen} restRotate={off * 8} />
              </div>
            );
          })}
        </div>
      ) : (
        <div
          className={
            layout === "single"
              ? "mx-auto w-full max-w-[320px]"
              : "grid grid-cols-1 justify-items-center gap-10 sm:grid-cols-2 xl:grid-cols-4"
          }
        >
          {cards.map((card) => (
            <div key={card.id} className="w-full max-w-[300px]">
              <HoloCard card={card} onOpen={setOpen} />
            </div>
          ))}
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${open.role} details`}
          className="anim-fade fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-md"
          onClick={() => setOpen(null)}
        >
          <div className="flex min-h-full items-center justify-center p-4 sm:p-8">
            <div
              className="anim-pop relative grid w-full max-w-5xl items-center gap-8 md:grid-cols-[minmax(0,380px)_1fr]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto w-full max-w-[380px]">
                <HoloCard card={open} />
              </div>
              <div className="rounded-2xl border border-line bg-surface/95 p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p
                      className="font-mono text-xs tracking-widest uppercase"
                      style={{ color: TYPE_COLORS[open.type].base }}
                    >
                      {open.dates} · {open.location}
                    </p>
                    <h3 className="mt-2 font-display text-2xl font-bold sm:text-3xl">{open.role}</h3>
                    <p className="mt-1 text-muted">{open.org}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(null)}
                    className="rounded-full border border-line p-2 text-muted transition hover:border-white/30 hover:text-white"
                    aria-label="Close"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
                <ul className="mt-6 space-y-3 text-[15px] leading-relaxed text-foreground/90">
                  {open.bullets.map((b) => (
                    <li key={b} className="flex gap-3">
                      <span
                        className="mt-2 h-1.5 w-1.5 flex-none rounded-full"
                        style={{ background: TYPE_COLORS[open.type].base }}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-wrap gap-2">
                  {open.stack.map((s) => (
                    <span key={s} className="rounded-full border border-line bg-surface-2 px-3 py-1 font-mono text-xs text-muted">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
