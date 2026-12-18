import { describe, expect, it, vi } from "vitest";
import type { Texture } from "three";
import type { Spread } from "../layout";
import { TextureCache, cardIdsNear, type Side } from "./textureCache";

function fakeTexture(name: string) {
  return { name, dispose: vi.fn() } as unknown as Texture & { dispose: ReturnType<typeof vi.fn> };
}

/** A load function whose promises the test settles by hand. */
function controlledLoad() {
  const pending = new Map<string, (t: Texture) => void>();
  const made = new Map<string, ReturnType<typeof fakeTexture>>();
  const load = vi.fn((id: string, side: Side) => {
    const key = `${id}:${side}`;
    return new Promise<Texture>((resolve) => pending.set(key, resolve));
  });
  const settle = async (key: string) => {
    const tex = fakeTexture(key);
    made.set(key, tex);
    pending.get(key)!(tex);
    await Promise.resolve();
    await Promise.resolve();
    return tex;
  };
  return { load, settle, made };
}

describe("TextureCache", () => {
  it("calls load once per (id, side) and returns null until the texture is ready", async () => {
    const { load, settle } = controlledLoad();
    const cache = new TextureCache(load);

    expect(cache.request("a", "face")).toBeNull();
    expect(cache.request("a", "face")).toBeNull();
    expect(cache.request("a", "back")).toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledWith("a", "face", expect.any(AbortSignal));
    expect(load).toHaveBeenCalledWith("a", "back", expect.any(AbortSignal));

    const tex = await settle("a:face");
    expect(cache.request("a", "face")).toBe(tex);
    expect(cache.request("a", "face")).toBe(tex);
    expect(load).toHaveBeenCalledTimes(2);
    expect(cache.size).toBe(2);
  });

  it("peek returns a ready texture without ever starting a load", async () => {
    const { load, settle } = controlledLoad();
    const cache = new TextureCache(load);
    expect(cache.peek("far", "face")).toBeNull();
    expect(load).not.toHaveBeenCalled();
    expect(cache.size).toBe(0);
    cache.request("a", "face");
    expect(cache.peek("a", "face")).toBeNull();
    const tex = await settle("a:face");
    expect(cache.peek("a", "face")).toBe(tex);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keepOnly disposes evicted textures and size drops accordingly", async () => {
    const { load, settle } = controlledLoad();
    const cache = new TextureCache(load);
    for (const id of ["a", "b", "c"]) cache.request(id, "face");
    cache.request("a", "back");
    const aFace = await settle("a:face");
    const aBack = await settle("a:back");
    const bFace = await settle("b:face");
    const cFace = await settle("c:face");
    expect(cache.size).toBe(4);

    cache.keepOnly(new Set(["b"]));
    expect(aFace.dispose).toHaveBeenCalledTimes(1);
    expect(aBack.dispose).toHaveBeenCalledTimes(1);
    expect(cFace.dispose).toHaveBeenCalledTimes(1);
    expect(bFace.dispose).not.toHaveBeenCalled();
    expect(cache.size).toBe(1);
    expect(cache.request("b", "face")).toBe(bFace);

    // An evicted card loads again when requested later.
    expect(cache.request("a", "face")).toBeNull();
    expect(load).toHaveBeenCalledTimes(5);
  });

  it("disposes a texture that finishes loading after it was evicted", async () => {
    const { load, settle } = controlledLoad();
    const cache = new TextureCache(load);
    cache.request("a", "face");
    cache.keepOnly(new Set());
    expect(cache.size).toBe(0);
    const late = await settle("a:face");
    expect(late.dispose).toHaveBeenCalledTimes(1);
    expect(cache.size).toBe(0);
  });

  it("aborts the signal of a load that is evicted before it finishes", () => {
    const signals = new Map<string, AbortSignal>();
    const load = vi.fn((id: string, side: Side, signal: AbortSignal) => {
      signals.set(`${id}:${side}`, signal);
      return new Promise<Texture>(() => {});
    });
    const cache = new TextureCache(load);
    cache.request("a", "face");
    cache.request("b", "face");
    cache.keepOnly(new Set(["b"]));
    expect(signals.get("a:face")!.aborted).toBe(true);
    expect(signals.get("b:face")!.aborted).toBe(false);
  });

  it("tells the listener when a texture becomes ready", async () => {
    const { load, settle } = controlledLoad();
    const onReady = vi.fn();
    const cache = new TextureCache(load, onReady);
    cache.request("a", "face");
    expect(onReady).not.toHaveBeenCalled();
    await settle("a:face");
    expect(onReady).toHaveBeenCalledWith("a", "face");
  });

  it("does not retry a failed load until the card is evicted", async () => {
    const load = vi.fn(() => Promise.reject(new Error("boom")));
    const cache = new TextureCache(load);
    expect(cache.request("a", "face")).toBeNull();
    await Promise.resolve();
    await Promise.resolve();
    expect(cache.request("a", "face")).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
    cache.keepOnly(new Set());
    cache.request("a", "face");
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe("cardIdsNear", () => {
  const sleeves = (...ids: string[]) => ({ kind: "sleeves" as const, section: "experience" as const, cardIds: ids });
  const spreads: Spread[] = [
    { left: { kind: "about" }, right: { kind: "skills" } },
    { left: sleeves("a", "b"), right: sleeves("c") },
    { left: sleeves("d"), right: sleeves("e") },
    { left: sleeves("f"), right: { kind: "contact" } },
  ];

  it("returns the cards on the current spread and its neighbours", () => {
    expect(cardIdsNear(spreads, 0)).toEqual(new Set(["a", "b", "c"]));
    expect(cardIdsNear(spreads, 2)).toEqual(new Set(["a", "b", "c", "d", "e", "f"]));
    expect(cardIdsNear(spreads, 3)).toEqual(new Set(["d", "e", "f"]));
  });
});
