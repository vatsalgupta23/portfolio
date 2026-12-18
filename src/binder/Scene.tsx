"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, PerformanceMonitor } from "@react-three/drei";
import { Vector3 } from "three";
import { Binder } from "./Binder";
import { CardsProvider, useCardStore, type CardStore } from "./cards/cardsContext";
import { FocusSync } from "./cards/FocusLayer";
import { InspectedCard } from "./cards/Inspector";
import { SlowWatch } from "./SlowWatch";
import { LinkSync } from "./pages/LinkMirrors";
import { CAMERA, cameraFor } from "./camera";
import { useBinder } from "./useBinder";

export { CAMERA } from "./camera";

/** Desk colours; Poster.tsx paints the same ones so the swap is seamless. */
export const DESK = { top: "#8a6444", far: "#3b2a1e" };

/** Average frame time above this drops DPR to 1 and turns shadows off. */
const SLOW_FRAME_MS = 22;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * Frames the binder (the desktop framing, or one page across a phone's width
 * in single mode) with idle "breathing" and pointer parallax around it; still
 * under reduced motion.
 */
function CameraRig({ still }: { still: boolean }) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const { state } = useBinder();
  const framing = useMemo(() => cameraFor(state.mode, aspect), [state.mode, aspect]);
  const target = useRef(new Vector3(...CAMERA.target));
  const goal = useRef(new Vector3());

  useFrame(({ clock, pointer }, delta) => {
    const t = clock.elapsedTime;
    goal.current.copy(framing.position);
    if (!still) {
      goal.current.x += Math.sin(t * 0.35) * 0.05 + pointer.x * 0.35;
      goal.current.y += Math.sin(t * 0.5) * 0.04 + pointer.y * 0.15;
      goal.current.z += Math.cos(t * 0.3) * 0.03;
    }
    const k = still ? 1 : Math.min(1, delta * 2.5);
    camera.position.lerp(goal.current, k);
    target.current.lerp(framing.target, k);
    camera.lookAt(target.current);
  });
  return null;
}

/**
 * PerformanceMonitor bounds that ignore loading: drei can't skip samples, so
 * a sampling window that overlapped a card capture gets bounds no average
 * can cross (no decline, no incline). `bounds` runs once per window.
 */
class CaptureGate {
  private windowStart = performance.now();
  constructor(private readonly store: CardStore) {}
  readonly bounds = (): [number, number] => {
    const since = this.windowStart;
    this.windowStart = performance.now();
    return this.store.capturedSince(since) ? [0, Infinity] : [1000 / SLOW_FRAME_MS, Infinity];
  };
  readonly busySince = (time: number) => this.store.capturedSince(time);
}

/** Calls onFirstFrame once the renderer has drawn its first frame. */
function FirstFrame({ onFirstFrame }: { onFirstFrame: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    // useFrame runs before the render; wait one more frame so it's on screen.
    requestAnimationFrame(onFirstFrame);
  });
  return null;
}

export default function Scene({
  onFirstFrame,
  onContextLost,
  onTooSlow,
}: {
  onFirstFrame: () => void;
  onContextLost: () => void;
  /** Still too slow after dropping DPR and shadows: show the 2D site. */
  onTooSlow: () => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [dpr, setDpr] = useState<number | [number, number]>([1, 2]);
  const [shadows, setShadows] = useState(true);
  const [degraded, setDegraded] = useState(false);
  const canvasEl = useRef<HTMLCanvasElement | null>(null);
  const store = useCardStore();
  const [gate] = useState(() => new CaptureGate(store));

  // Detach before <Canvas> unmounts: R3F forces a context loss on unmount,
  // which must not be mistaken for a GPU reset.
  useEffect(
    () => () => {
      canvasEl.current?.removeEventListener("webglcontextlost", onContextLost);
    },
    [onContextLost],
  );

  return (
    <Canvas
      dpr={dpr}
      shadows={shadows}
      camera={{ position: [...CAMERA.position], fov: CAMERA.fov, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      aria-hidden
      onCreated={({ gl }) => {
        // GPU reset, driver crash, or a mobile tab losing its context: show the 2D site.
        canvasEl.current = gl.domElement;
        gl.domElement.addEventListener("webglcontextlost", onContextLost);
      }}
    >
      <PerformanceMonitor
        bounds={gate.bounds}
        onDecline={() => {
          setDpr(1);
          setShadows(false);
          setDegraded(true);
        }}
      />
      {/* Still unusably slow once degraded (software rendering): the 2D site takes over. */}
      {degraded && <SlowWatch onSlow={onTooSlow} busySince={gate.busySince} />}
      <color attach="background" args={[DESK.far]} />
      <fog attach="fog" args={[DESK.far, 9, 22]} />

      <hemisphereLight args={["#fff4e2", "#3a2a1c", 0.55]} />
      <directionalLight
        position={[-3.5, 7, 3]}
        intensity={2.2}
        color="#ffe9cf"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      <directionalLight position={[4, 3, -2]} intensity={0.45} color="#cfe0ff" />

      {/* Desk */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={DESK.top} roughness={0.85} metalness={0} />
      </mesh>
      {shadows && <ContactShadows position={[0, 0.005, 0]} scale={8} blur={2.4} far={2} opacity={0.55} />}

      <CardsProvider>
        <Binder reducedMotion={reducedMotion} />
        <CameraRig still={reducedMotion} />
        {/* After the camera rig: these follow the camera as it moves this frame. */}
        <InspectedCard reducedMotion={reducedMotion} />
        <FocusSync />
        <LinkSync />
      </CardsProvider>
      <FirstFrame onFirstFrame={onFirstFrame} />
    </Canvas>
  );
}
