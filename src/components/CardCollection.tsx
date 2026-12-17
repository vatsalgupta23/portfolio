"use client";

import { useEffect, useState } from "react";
import type { CardData } from "@/data/resume";
import { HoloCard } from "./HoloCard";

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
        // Sizes are relative to the fan's own width so the outer cards never
        // poke past the column (and get clipped) at any screen size.
        <div className="relative mx-auto aspect-[1/0.98] w-full max-w-[440px] [container-type:inline-size]">
          {cards.map((card, i) => {
            const mid = (cards.length - 1) / 2;
            const off = i - mid;
            return (
              <div
                key={card.id}
                className="absolute top-[4cqw] left-1/2 w-[56cqw] transition-[z-index] hover:z-30"
                style={{
                  transform: `translateX(calc(-50% + ${off * 17}cqw)) translateY(${Math.abs(off) * 4}cqw)`,
                  zIndex: 10 + i,
                }}
              >
                <HoloCard card={card} onOpen={setOpen} restRotate={off * 7} />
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
          className="anim-fade fixed inset-0 z-50 overflow-y-auto bg-[#1d1a15]/70"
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
              <div className="rounded-sm border border-line bg-surface p-6 shadow-[0_2px_0_rgba(0,0,0,0.04)] sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-muted">
                      {open.dates} · {open.location}
                    </p>
                    <h3 className="mt-2 font-serif text-2xl font-semibold sm:text-3xl">{open.role}</h3>
                    <p className="mt-1 text-muted">{open.org}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(null)}
                    className="font-mono text-sm text-muted underline decoration-line underline-offset-4 hover:text-accent"
                  >
                    close
                  </button>
                </div>
                <ul className="mt-6 list-disc space-y-3 pl-5 leading-relaxed marker:text-muted">
                  {open.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
                <p className="mt-6 border-t border-line pt-4 font-mono text-xs leading-relaxed text-muted">
                  {open.stack.join(", ")}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
