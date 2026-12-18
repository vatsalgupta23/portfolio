"use client";

import { useCallback, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Camera } from "three";
import { resting } from "../pageTurn";
import { useBinder } from "../useBinder";
import { cardById, isShown } from "./CardMesh";
import { useCardStore, type CardStore } from "./cardsContext";
import { CARD, screenRectInto, type Rect } from "./geometry";

/** Ids of the cards on the pages lying open (or about to: the turn's target). */
function useOpenCardIds(): string[] {
  const { state, spreads } = useBinder();
  if (!state.open || state.inspecting !== null) return [];
  const { left, right } = resting(spreads, state.mode, state.index);
  return [left, right].flatMap((p) => (p?.kind === "sleeves" ? p.cardIds : []));
}

/**
 * Keyboard and screen-reader access to the cards on the open pages: one
 * real button per card, kept over the card's projected screen rect by
 * <FocusSync> (so focus and magnifiers land in the right place). They take
 * no pointer events (the canvas handles the mouse) and draw nothing: the
 * focus ring is drawn in 3D on the focused card. Enter inspects.
 */
export function FocusLayer() {
  const { state, dispatch } = useBinder();
  const store = useCardStore();
  const ids = useOpenCardIds();
  const dispatchInspect = useCallback((cardId: string) => dispatch({ type: "inspect", cardId }), [dispatch]);

  // Putting a card back returns focus to its button (when focus had nowhere else to be).
  const [last, setLast] = useState<string | null>(null);
  if (state.inspecting !== null && state.inspecting !== last) setLast(state.inspecting);
  useEffect(() => {
    if (state.inspecting !== null || last === null) return;
    const focused = document.activeElement;
    if (!focused || focused === document.body) store.buttons.get(last)?.focus({ preventScroll: true });
  }, [state.inspecting, last, store]);

  return (
    <div className="binder-cards">
      {ids.map((id) => (
        <CardFocusButton key={id} id={id} store={store} onInspect={dispatchInspect} />
      ))}
    </div>
  );
}

/**
 * One card's focus button. Its ref callback is stable per id, so it runs
 * once on mount and once on unmount, not on every render (a cleanup each
 * render would clear the 3D focus ring, the button's only focus indicator).
 */
function CardFocusButton({ id, store, onInspect }: { id: string; store: CardStore; onInspect: (id: string) => void }) {
  const ref = useCallback(
    (el: HTMLButtonElement | null) => {
      if (!el) return;
      store.buttons.set(id, el);
      // Its card may already be lying here (e.g. just put back): place it
      // over the card now, so it's focusable at once and never shown misplaced.
      store.placeButton?.(el, id);
      return () => {
        if (store.buttons.get(id) === el) store.buttons.delete(id);
        store.clearFocused(id);
      };
    },
    [id, store],
  );
  const card = cardById.get(id);
  if (!card) return null;
  return (
    <button
      type="button"
      ref={ref}
      aria-label={`${card.role} at ${card.org}, open card`}
      onFocus={(e) => {
        // A ring for keyboard focus, not for focus put back after a click.
        store.setFocused(e.currentTarget.matches(":focus-visible") ? id : null);
      }}
      onBlur={() => store.clearFocused(id)}
      onClick={() => onInspect(id)}
    />
  );
}

/** Card corners in its local plane. */
const CORNERS = [
  [-CARD.width / 2, -CARD.height / 2],
  [CARD.width / 2, -CARD.height / 2],
  [-CARD.width / 2, CARD.height / 2],
  [CARD.width / 2, CARD.height / 2],
] as const;

class RectSync {
  private readonly v = new Vector3();
  private readonly ndc = new Float32Array(8);
  private readonly rect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  private readonly placed = new WeakMap<HTMLButtonElement, Rect>();
  private camera: Camera | null = null;
  private width = 0;
  private height = 0;

  constructor(private readonly store: CardStore) {}

  run(camera: Camera, width: number, height: number) {
    this.camera = camera;
    this.width = width;
    this.height = height;
    this.store.buttons.forEach(this.place);
  }

  private readonly place = (button: HTMLButtonElement, id: string) => {
    const { v, ndc, rect, camera } = this;
    const mesh = this.store.slots.get(id);
    // No sleeve for this card yet (its page is still turning in): nothing to point at.
    if (!mesh) {
      if (button.style.visibility !== "hidden") button.style.visibility = "hidden";
      return;
    }
    if (!camera || !isShown(mesh.parent)) return;
    mesh.updateWorldMatrix(true, false);
    for (let i = 0; i < 4; i++) {
      v.set(CORNERS[i][0], CORNERS[i][1], 0).applyMatrix4(mesh.matrixWorld).project(camera);
      ndc[2 * i] = v.x;
      ndc[2 * i + 1] = v.y;
    }
    screenRectInto(rect, ndc, 4, this.width, this.height);
    let prev = this.placed.get(button);
    if (
      prev &&
      Math.abs(prev.x - rect.x) < 0.5 &&
      Math.abs(prev.y - rect.y) < 0.5 &&
      Math.abs(prev.width - rect.width) < 0.5 &&
      Math.abs(prev.height - rect.height) < 0.5
    ) {
      if (button.style.visibility !== "visible") button.style.visibility = "visible";
      return;
    }
    if (!prev) {
      prev = { x: 0, y: 0, width: 0, height: 0 };
      this.placed.set(button, prev);
    }
    Object.assign(prev, rect);
    button.style.transform = `translate(${rect.x.toFixed(1)}px, ${rect.y.toFixed(1)}px)`;
    button.style.width = `${rect.width.toFixed(1)}px`;
    button.style.height = `${rect.height.toFixed(1)}px`;
    // Shown only once it sits over its card.
    if (button.style.visibility !== "visible") button.style.visibility = "visible";
  };

  /** Places one button now, with the last frame's camera (FocusLayer, on mount). */
  readonly placeNow = (button: HTMLButtonElement, id: string) => this.place(button, id);
}

/**
 * Inside the canvas: each frame, moves every focus button over its card's
 * projected rect. Writes styles only when the rect moved by half a pixel;
 * nothing is allocated per frame otherwise.
 */
export function FocusSync() {
  const store = useCardStore();
  const [sync] = useState(() => new RectSync(store));
  useEffect(() => {
    store.setPlaceButton(sync.placeNow);
    return () => store.setPlaceButton(null);
  }, [store, sync]);
  useFrame(({ camera, size }) => sync.run(camera, size.width, size.height));
  return null;
}
