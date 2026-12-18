"use client";

import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import type { Object3D, Texture } from "three";
import type { PageContent } from "../layout";
import { createPageArt } from "../pageTextures";
import { useBinder } from "../useBinder";
import { cardById } from "./CardMesh";
import { rasterizeCard } from "./rasterize";
import { cardIdsNear, cardTexture, TextureCache } from "./textureCache";

/**
 * Mutable state shared between the 3D cards and the HTML layer, read and
 * written from frame loops and event handlers (never rendered from, so
 * changing it re-renders nothing).
 */
export class CardStore {
  /** In-sleeve card meshes of the pages lying open, by card id. */
  readonly slots = new Map<string, Object3D>();
  /** Hidden focus buttons over those cards (FocusLayer), by card id. */
  readonly buttons = new Map<string, HTMLButtonElement>();
  /** Card whose focus button has keyboard focus (drawn with a 3D focus ring). */
  focused: string | null = null;
  /** Card under the pointer. */
  hovered: string | null = null;
  /** Card lifted out of its sleeve by the inspector (its sleeve shows empty). */
  out: string | null = null;
  /** performance.now() since when the binder has been open and still (no turn, cover settled). */
  restingSince: number | null = null;

  /** Called every frame by the binder. */
  setResting(resting: boolean, now: number) {
    if (!resting) this.restingSince = null;
    else this.restingSince ??= now;
  }

  setFocused(id: string | null) {
    this.focused = id;
  }
  /** Clears focus/hover/out only if it is still `id`'s. */
  clearFocused(id: string) {
    if (this.focused === id) this.focused = null;
  }
  setHovered(id: string | null) {
    this.hovered = id;
  }
  clearHovered(id: string) {
    if (this.hovered === id) this.hovered = null;
  }
  setOut(id: string | null) {
    this.out = id;
  }
  clearOut(id: string) {
    if (this.out === id) this.out = null;
  }
}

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

/** Resolves once the browser has drawn a frame. */
const afterNextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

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
    const faceCanvas = (id: string) => {
      const image = cache.request(id, "face")?.image;
      return image instanceof HTMLCanvasElement ? image : null;
    };
    const art = createPageArt(faceCanvas);
    // Captures run one at a time, each after a drawn frame and only while
    // the binder is at rest, so page turns and the cover never stall on them.
    let turn: Promise<unknown> = Promise.resolve();
    const cache = new TextureCache(
      async (id, side, signal) => {
        const card = cardById.get(id);
        if (!card) throw new Error(`unknown card ${id}`);
        const mine = turn
          .then(afterNextFrame, afterNextFrame)
          .then(() => whenResting(store, signal))
          .then(() => rasterizeCard(card, side, RASTER_SCALE, signal));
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

  const spreadIndex = state.mode === "spread" ? state.index : Math.floor(state.index / 2);
  // Nothing is rasterized until the binder opens: a visitor who never opens
  // it pays nothing, and the first paint of the closed binder stays light.
  useEffect(() => {
    if (!state.open) return;
    const near = cardIdsNear(spreads, spreadIndex);
    value.cache.keepOnly(near);
    // Faces for the open spread first, then its neighbours.
    const here = cardIdsNear(spreads.slice(spreadIndex, spreadIndex + 1), 0);
    for (const id of here) value.cache.request(id, "face");
    for (const id of near) value.cache.request(id, "face");
  }, [value, spreads, spreadIndex, state.open]);

  useEffect(() => dispose, [dispose]);

  return createElement(CardsContext.Provider, { value }, children);
}

/** Null outside <CardsProvider> (the binder then prints placeholder pages). */
export function useCards(): Cards | null {
  return useContext(CardsContext);
}
