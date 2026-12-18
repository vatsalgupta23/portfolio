export type FontsResult = "ready" | "timeout";

/**
 * Resolves "ready" once the page's fonts have loaded, or "timeout" after
 * `timeoutMs` if they never do (blocked or very slow font requests), so card
 * rasterization always starts (Review Focus 4). Without a FontFaceSet there
 * is nothing to wait for.
 */
export function waitForFonts(timeoutMs = 3000): Promise<FontsResult> {
  const fonts = typeof document === "undefined" ? undefined : document.fonts;
  if (!fonts) return Promise.resolve("ready");
  return new Promise<FontsResult>((resolve) => {
    const timer = setTimeout(() => resolve("timeout"), timeoutMs);
    fonts.ready.then(
      () => {
        clearTimeout(timer);
        resolve("ready");
      },
      () => {
        clearTimeout(timer);
        resolve("ready");
      },
    );
  });
}
