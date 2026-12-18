import type { Object3D } from "three";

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
  /** performance.now() since when the binder has been open and still (no turn, cover settled, no card flying). */
  restingSince: number | null = null;
  /** The inspector's card is lifting, flipping or flying home. */
  private inspectorMoving = false;
  /** Moves a focus button over its card right away (set by FocusSync in the canvas). */
  placeButton: ((button: HTMLButtonElement, id: string) => void) | null = null;
  setPlaceButton(fn: ((button: HTMLButtonElement, id: string) => void) | null) {
    this.placeButton = fn;
  }
  /** A card capture is in progress (main-thread work: frames stall). */
  capturing = false;
  /** When the last capture ended (null: none yet). */
  private captureEnd: number | null = null;

  /** Called every frame by the binder. */
  setResting(resting: boolean, now: number) {
    if (!resting || this.inspectorMoving) this.restingSince = null;
    else this.restingSince ??= now;
  }
  /** Called every frame by the inspector. */
  setInspectorMoving(moving: boolean) {
    this.inspectorMoving = moving;
  }
  beginCapture() {
    this.capturing = true;
  }
  endCapture(now: number) {
    this.capturing = false;
    this.captureEnd = now;
  }
  /**
   * True if a capture was running at any point since `time`: frame-rate
   * checks (SlowWatch, PerformanceMonitor) must not count that stretch.
   */
  capturedSince(time: number): boolean {
    return this.capturing || (this.captureEnd !== null && this.captureEnd >= time);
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
