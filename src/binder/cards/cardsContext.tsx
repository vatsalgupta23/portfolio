"use client";

import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import type { Texture } from "three";
import type { CardData } from "@/data/resume";
import { spreadOfPage, type PageContent } from "../layout";
import { createPageArt } from "../pageTextures";
import { useBinder } from "../useBinder";
import { cardById } from "./CardMesh";
import { CardStore } from "./cardStore";
import { rasterizeCard } from "./rasterize";
import { cardIdsNear, cardTexture, TextureCache, type Side } from "./textureCache";

export { CardStore };

const StoreContext = createContext<CardStore | null>(null);

/** Wraps both the canvas and the HTML controls (R3F bridges it into the scene). */
export function CardStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new CardStore());
  return createElement(StoreContext.Provider, { value: store }, children);
}

export function useCardStore(): CardStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useCardStore must be used inside <CardStoreProvider>");
  return store;
}

type Cards = {
  cache: TextureCache;
  store: CardStore;
  renderPage: (content: PageContent | null) => Texture;
};

const CardsContext = createContext<Cards | null>(null);

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Spaces captures out: at least one clean frame drawn, then the browser's
 * next idle period (requestIdleCallback where it exists, else one more frame).
 */
async function breather(): Promise<void> {
  await nextFrame();
  if (typeof requestIdleCallback === "function") {
    await new Promise<void>((resolve) => requestIdleCallback(() => resolve(), { timeout: 1000 }));
  } else {
    await nextFrame();
  }
}

/** A capture starts only after the binder has been still this long. */
const REST_MS = 400;

/**
 * Resolves once the binder has been at rest for REST_MS (checked each
 * frame), so captures (main-thread work) never land in a page turn or the
 * cover opening. Rejects if the load is abandoned meanwhile.
 */
function whenResting(store: CardStore, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const check = () => {
      if (signal.aborted) return reject(signal.reason);
      const since = store.restingSince;
      if (since !== null && performance.now() - since >= REST_MS) return resolve();
      requestAnimationFrame(check);
    };
    check();
  });
}

/** Card faces are rasterized at 3 × 300 × 419 CSS px. */
const RASTER_SCALE = 3;

/**
 * Inside the <Canvas>: owns the card texture cache (faces for the open
 * spread and the spreads either side of it; backs on demand), and the page
 * art that prints those cards into their sleeves (seen while pages turn).
 * Everything is disposed on unmount.
 */
export function CardsProvider({ children }: { children: ReactNode }) {
  const store = useCardStore();
  const gl = useThree((s) => s.gl);
  const { state, spreads } = useBinder();

  const [{ value, dispose }] = useState(() => {
    const maxAnisotropy = gl.capabilities.getMaxAnisotropy();
    // Read-only: printing leaf art must not queue captures for distant cards.
    const faceCanvas = (id: string) => {
      const image = cache.peek(id, "face")?.image;
      return image instanceof HTMLCanvasElement ? image : null;
    };
    const art = createPageArt(faceCanvas);
    // Captures run one at a time, spaced out by a clean frame and an idle
    // period, and only while the binder is at rest, so page turns, the cover
    // and the inspected card never stall on them. While one runs the store
    // says so, and frame-rate checks skip that stretch (loading isn't slowness).
    let turn: Promise<unknown> = Promise.resolve();
    const capture = async (card: CardData, side: Side, signal: AbortSignal) => {
      store.beginCapture();
      try {
        return await rasterizeCard(card, side, RASTER_SCALE, signal);
      } finally {
        store.endCapture(performance.now());
      }
    };
    const cache = new TextureCache(
      async (id, side, signal) => {
        const card = cardById.get(id);
        if (!card) throw new Error(`unknown card ${id}`);
        const mine = turn
          .then(breather, breather)
          .then(() => whenResting(store, signal))
          .then(() => capture(card, side, signal));
        turn = mine.catch(() => undefined);
        const canvas = await mine;
        const texture = cardTexture(canvas, maxAnisotropy);
        // Upload now (the capture already cost a frame) rather than on first draw mid-turn.
        gl.initTexture(texture);
        return texture;
      },
      (id, side) => {
        if (side === "face") art.refresh(id);
      },
    );
    const cards: Cards = { cache, store, renderPage: art.render };
    return {
      value: cards,
      dispose: () => {
        cache.dispose();
        art.dispose();
      },
    };
  });

  const spreadIndex = state.mode === "spread" ? state.index : spreadOfPage(spreads, state.index);
  // Nothing is rasterized until the binder opens: a visitor who never opens
  // it pays nothing, and the first paint of the closed binder stays light.
  useEffect(() => {
    if (!state.open) return;
    const near = cardIdsNear(spreads, spreadIndex);
    value.cache.keepOnly(near);
    // Faces for the open spread first, then its neighbours, then the open
    // spread's backs (so a first inspect doesn't capture mid-lift).
    const here = cardIdsNear(spreads.slice(spreadIndex, spreadIndex + 1), 0);
    for (const id of here) value.cache.request(id, "face");
    for (const id of near) value.cache.request(id, "face");
    for (const id of here) value.cache.request(id, "back");
  }, [value, spreads, spreadIndex, state.open]);

  useEffect(() => dispose, [dispose]);

  return createElement(CardsContext.Provider, { value }, children);
}

/** Null outside <CardsProvider> (the binder then prints placeholder pages). */
export function useCards(): Cards | null {
  return useContext(CardsContext);
}
