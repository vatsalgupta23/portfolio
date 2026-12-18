"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { createSlowWatch } from "./slowFallback";

/**
 * Measuring window after quality has been lowered. SwiftShader (the software
 * renderer in CI) runs the scene at ~6–10 fps, so this also bounds how long a
 * 3D e2e test may take: see the task report for the tuning.
 */
export const SLOW_WINDOW_MS = 5_000;

/** Mounted once quality is already degraded; calls onSlow if a whole window is still too slow. */
export function SlowWatch({ minFps, onSlow }: { minFps: number; onSlow: () => void }) {
  const [tick] = useState(() => createSlowWatch({ windowMs: SLOW_WINDOW_MS, minFps }));
  const done = useRef(false);
  useFrame(() => {
    if (done.current || tick(performance.now()) !== "slow") return;
    done.current = true;
    console.warn("3D view is too slow on this device, showing the 2D site instead.");
    onSlow();
  });
  return null;
}
