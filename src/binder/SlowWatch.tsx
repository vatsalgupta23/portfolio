"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { createSlowWatch, SLOW_FALLBACK_FPS } from "./slowFallback";

/** Measuring window once quality has been lowered. */
export const SLOW_WINDOW_MS = 5_000;

/**
 * Mounted once quality is already degraded (DPR 1, no shadows). Calls onSlow
 * if a whole window still averages under SLOW_FALLBACK_FPS. Paused while the
 * tab is hidden and for 2 s after it's visible again. Frames that overlapped
 * a card capture (`busySince(previous frame time)`) are not counted.
 */
export function SlowWatch({
  onSlow,
  busySince = () => false,
}: {
  onSlow: () => void;
  busySince?: (time: number) => boolean;
}) {
  const lastFrame = useRef(-Infinity);
  const [watch] = useState(() => createSlowWatch({ windowMs: SLOW_WINDOW_MS, minFps: SLOW_FALLBACK_FPS }));
  const done = useRef(false);

  useEffect(() => {
    const onVisibility = () => watch.setHidden(document.hidden, performance.now());
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [watch]);

  useFrame(() => {
    const now = performance.now();
    const busy = busySince(lastFrame.current);
    lastFrame.current = now;
    if (done.current || watch.tick(now, busy) !== "slow") return;
    done.current = true;
    console.warn("3D view is too slow on this device, showing the 2D site instead.");
    onSlow();
  });
  return null;
}
