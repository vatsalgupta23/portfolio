export type CapabilityEnv = {
  webgl2: boolean;
  cores: number;
  reducedMotion: boolean;
  saveData: boolean;
};

/**
 * Whether this device gets the 3D binder. Reduced motion does not opt out:
 * it only turns idle motion off and shortens transitions.
 *
 * VIEW_SCRIPT (src/app/view-script.ts) repeats these rules in plain JS for
 * the inline <head> script; capability.test.ts checks the two agree.
 */
export function canUse3D(env: CapabilityEnv): boolean {
  if (!env.webgl2) return false;
  if (env.cores <= 2) return false;
  if (env.saveData) return false;
  return true;
}

/** Probes the current browser. Client-only. */
export function probeEnv(): CapabilityEnv {
  let webgl2 = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl2 = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl2 = false;
  }
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  return {
    webgl2,
    cores: nav.hardwareConcurrency || 4,
    reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    saveData: !!nav.connection?.saveData,
  };
}
