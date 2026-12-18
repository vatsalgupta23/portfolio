import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
  type Texture,
} from "three";
import type { Spread } from "../layout";

export type Side = "face" | "back";

type Entry = { texture: Texture | null; controller: AbortController };

const keyOf = (id: string, side: Side) => `${id}:${side}`;
const idOf = (key: string) => key.slice(0, key.lastIndexOf(":"));

/**
 * Lazily loaded card textures. `request` starts a load once per (id, side)
 * and returns null until it is ready; `keepOnly` disposes every texture for
 * cards outside the given set (including loads still in flight, which are
 * disposed when they land, and whose AbortSignal is aborted so a queued
 * capture can be skipped). A failed load leaves its entry empty and is not
 * retried until the card has been evicted, so a broken card cannot trigger a
 * load every frame.
 */
export class TextureCache {
  private entries = new Map<string, Entry>();

  constructor(
    private readonly load: (id: string, side: Side, signal: AbortSignal) => Promise<Texture>,
    private readonly onReady?: (id: string, side: Side) => void,
  ) {}

  get size(): number {
    return this.entries.size;
  }

  /** The texture if it's already loaded; never starts a load. */
  peek(id: string, side: Side): Texture | null {
    return this.entries.get(keyOf(id, side))?.texture ?? null;
  }

  request(id: string, side: Side): Texture | null {
    const key = keyOf(id, side);
    const hit = this.entries.get(key);
    if (hit) return hit.texture;

    const entry: Entry = { texture: null, controller: new AbortController() };
    this.entries.set(key, entry);
    this.load(id, side, entry.controller.signal).then(
      (texture) => {
        if (this.entries.get(key) !== entry) {
          texture.dispose();
          return;
        }
        entry.texture = texture;
        this.onReady?.(id, side);
      },
      () => {
        // Left empty: not retried while the card stays in the cache.
      },
    );
    return null;
  }

  keepOnly(ids: Set<string>): void {
    for (const [key, entry] of this.entries) {
      if (ids.has(idOf(key))) continue;
      entry.texture?.dispose();
      entry.controller.abort();
      this.entries.delete(key);
    }
  }

  dispose(): void {
    this.keepOnly(new Set());
  }
}

/** Ids of the cards on spread `index` and the spreads either side of it. */
export function cardIdsNear(spreads: Spread[], index: number): Set<string> {
  const ids = new Set<string>();
  for (let i = index - 1; i <= index + 1; i++) {
    const spread = spreads[i];
    if (!spread) continue;
    for (const page of [spread.left, spread.right]) {
      if (page?.kind === "sleeves") page.cardIds.forEach((id) => ids.add(id));
    }
  }
  return ids;
}

/**
 * Wraps a rasterized card in a texture: sRGB, mipmapped, with the renderer's
 * best anisotropic filtering so cards stay sharp at grazing angles.
 */
export function cardTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
