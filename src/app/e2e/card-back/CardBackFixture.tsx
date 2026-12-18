"use client";

import { useEffect, useRef, useState } from "react";
import { experience } from "@/data/resume";
import { CardBack } from "@/binder/cards/CardBack";
import { drawFallbackCard } from "@/binder/cards/fallbackCanvas";
import { rasterizeCard } from "@/binder/cards/rasterize";
import { LONG_CARD } from "./fixture";

type Result = { id: string; side: string; source: string; width: number; height: number; blank: boolean };

/** True when the centre of the canvas is fully transparent (nothing drawn). */
function isBlank(canvas: HTMLCanvasElement): boolean {
  const g = canvas.getContext("2d");
  if (!g) return true;
  const { data } = g.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1);
  return data[3] === 0;
}

export function CardBackFixture() {
  const [results, setResults] = useState<Result[] | null>(null);
  const shelf = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    const el = shelf.current;
    // The canvas fallback, drawn directly, for visual review next to the captures.
    for (const side of ["face", "back"] as const) {
      const canvas = drawFallbackCard(LONG_CARD, side);
      canvas.style.width = "300px";
      canvas.dataset.card = `${LONG_CARD.id}:${side}:fallback`;
      el?.appendChild(canvas);
    }
    const jobs = [experience[0], LONG_CARD].flatMap((card) =>
      (["face", "back"] as const).map(async (side) => {
        const canvas = await rasterizeCard(card, side);
        // Shown at card size for visual review of the textures.
        canvas.style.width = "300px";
        canvas.dataset.card = `${card.id}:${side}`;
        if (live) el?.appendChild(canvas);
        return {
          id: card.id,
          side,
          source: canvas.dataset.source ?? "unknown",
          width: canvas.width,
          height: canvas.height,
          blank: isBlank(canvas),
        };
      }),
    );
    void Promise.all(jobs).then((r) => live && setResults(r));
    return () => {
      live = false;
      el?.replaceChildren();
    };
  }, []);

  return (
    <main className="flex flex-wrap gap-8 p-8">
      <CardBack card={LONG_CARD} testId="card-back-long" />
      <CardBack card={experience[0]} testId="card-back-real" />
      <div ref={shelf} data-testid="raster-shelf" className="flex flex-wrap gap-4" />
      <output
        data-testid="raster-results"
        data-done={results ? "true" : "false"}
        data-results={JSON.stringify(results ?? [])}
      />
    </main>
  );
}
