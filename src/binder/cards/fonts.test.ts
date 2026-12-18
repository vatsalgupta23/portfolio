import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitForFonts } from "./fonts";

type FakeDoc = { fonts?: { ready: Promise<unknown> } };
const g = globalThis as unknown as { document?: FakeDoc };

describe("waitForFonts", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    delete g.document;
  });

  it('resolves "timeout" after 3000 ms when fonts never finish (Review Focus 4)', async () => {
    g.document = { fonts: { ready: new Promise(() => {}) } };
    let result: string | undefined;
    void waitForFonts().then((r) => (result = r));

    await vi.advanceTimersByTimeAsync(2999);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toBe("timeout");
  });

  it('resolves "ready" as soon as document.fonts.ready resolves', async () => {
    let done!: () => void;
    g.document = { fonts: { ready: new Promise<void>((r) => (done = r)) } };
    let result: string | undefined;
    void waitForFonts(3000).then((r) => (result = r));

    await vi.advanceTimersByTimeAsync(500);
    expect(result).toBeUndefined();
    done();
    await vi.advanceTimersByTimeAsync(0);
    expect(result).toBe("ready");
    // The timeout timer is cleared once fonts are ready.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('honours a custom timeout and resolves "ready" without a FontFaceSet', async () => {
    g.document = { fonts: { ready: new Promise(() => {}) } };
    const p = waitForFonts(100);
    await vi.advanceTimersByTimeAsync(100);
    await expect(p).resolves.toBe("timeout");

    g.document = {};
    await expect(waitForFonts()).resolves.toBe("ready");
  });
});
