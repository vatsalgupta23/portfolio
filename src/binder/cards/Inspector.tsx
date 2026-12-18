"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Euler, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Vector3, type Mesh } from "three";
import type { CardData } from "@/data/resume";
import { pagesInOrder } from "../layout";
import { springStep } from "../pageTurn";
import { useBinder } from "../useBinder";
import { applyCard, CardMesh, cardById, isShown, setCardOpacity, useCardMaterials } from "./CardMesh";
import { useCards } from "./cardsContext";
import { setCardMap, setFoilDrive } from "./foil";
import { inspectPlacement } from "./geometry";

/** Pointer tilt while inspecting (degrees), like the 2D HoloCard. */
const TILT_X = (12 * Math.PI) / 180;
const TILT_Y = (14 * Math.PI) / 180;
/** Lift out of the sleeve / return (≈ 0.6 s), flip (≈ 0.5 s) and slide aside for details. */
const LIFT_STIFFNESS = 90;
const FLIP_STIFFNESS = 110;
const MOVE_STIFFNESS = 120;
/** Reduced motion: lifts, returns and flips are fades this long (seconds). */
const FADE_S = 0.2;
/** How dark the binder gets behind an inspected card. */
const DIM = 0.55;
const CLICK_SLOP_PX = 6;
/** The details panel, controlled (shown) by the Flip button. */
const DETAILS_ID = "binder-card-details";

/**
 * A project's repo / live links (only URLs from resume.ts), labelled as on
 * the 2D site. Opened in a new tab without access back to the binder.
 */
function CardLinks({ links }: { links: CardData["links"] }) {
  if (!links?.repo && !links?.live) return null;
  return (
    <>
      {links.repo && (
        <a href={links.repo} target="_blank" rel="noopener noreferrer">
          Code on GitHub
        </a>
      )}
      {links.live && (
        <a href={links.live} target="_blank" rel="noopener noreferrer">
          Live site
        </a>
      )}
    </>
  );
}

/** Ids of every card, in binder order (prev/next while inspecting). */
export function useCardOrder(): string[] {
  const { spreads } = useBinder();
  return useMemo(() => pagesInOrder(spreads).flatMap((p) => (p.kind === "sleeves" ? p.cardIds : [])), [spreads]);
}

const ease = (t: number) => t * t * (3 - 2 * t);

type Spring = { x: number; v: number };

/** Inspector motion state and scratch objects (mutated every frame, never reallocated). */
function makeAnim() {
  return {
    lift: { x: 0, v: 0 } as Spring,
    flip: { x: 0, v: 0 } as Spring,
    tiltX: 0,
    tiltY: 0,
    offX: { x: 0, v: 0 } as Spring,
    offY: { x: 0, v: 0 } as Spring,
    dist: { x: 0, v: 0 } as Spring,
    /** Offsets start at their goal the first time a card is shown. */
    placed: false,
    fade: 0,
    /** Reduced motion: which side is showing (it swaps while faded out). */
    side: 0,
    done: false,
    from: new Vector3(),
    fromQ: new Quaternion(),
    fromS: new Vector3(),
    to: new Vector3(),
    toQ: new Quaternion(),
    tilt: new Quaternion(),
    euler: new Euler(),
    local: new Vector3(),
  };
}
type Anim = ReturnType<typeof makeAnim>;

/** Springs toward a target, or jumps there (reduced motion). */
function follow(s: { x: number; v: number }, target: number, delta: number, snap: boolean) {
  if (snap) {
    s.x = target;
    s.v = 0;
  } else springStep(s, target, delta, MOVE_STIFFNESS);
}

/**
 * The inspected card, in front of the camera at ~70% of the viewport height
 * over a dimmed binder. It flies out of its sleeve (and back), tilts with the
 * pointer, and turns 180° to show its back; clicking it flips it, clicking
 * the backdrop puts it back. Under reduced motion it fades in and out in
 * place, flips by crossfading, and doesn't tilt. All motion is in useFrame
 * on preallocated objects.
 */
export function InspectedCard({ reducedMotion }: { reducedMotion: boolean }) {
  const { state, dispatch } = useBinder();
  const cards = useCards();
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const materials = useCardMaterials(true);
  const mesh = useRef<Mesh>(null);
  const backdrop = useRef<Mesh>(null);

  // The card on show: the inspected one, or the one still flying home.
  const [shown, setShown] = useState<string | null>(null);
  if (state.inspecting !== null && state.inspecting !== shown) setShown(state.inspecting);
  const active = state.inspecting ?? shown;
  const card = active ? cardById.get(active) : undefined;

  useEffect(() => {
    if (card) applyCard(materials, card);
  }, [card, materials]);

  const details = state.inspecting !== null && state.flipped;
  const goal = useMemo(
    () => inspectPlacement({ fov: camera.fov, aspect: size.width / Math.max(1, size.height), details }),
    [camera.fov, size.width, size.height, details],
  );

  const [parts] = useState(() => ({
    geometry: new PlaneGeometry(1, 1),
    dim: new MeshBasicMaterial({ color: "#0b0805", transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
  }));
  useEffect(
    () => () => {
      parts.geometry.dispose();
      parts.dim.dispose();
    },
    [parts],
  );
  const anim = useRef<Anim | null>(null);

  // A new card on show starts from its sleeve (or, under reduced motion, invisible).
  useEffect(() => {
    if (!active) return;
    const m = (anim.current ??= makeAnim());
    m.done = false;
    m.flip.x = m.flip.v = 0;
    m.side = 0;
    cards?.store.setOut(active);
  }, [active, cards]);

  useFrame(({ pointer }, delta) => {
    const el = mesh.current;
    if (!cards) return;
    if (!el || !card) {
      cards.store.setInspectorMoving(false);
      return;
    }
    const m = (anim.current ??= makeAnim());
    const { store, cache } = cards;
    const inspecting = state.inspecting === card.id;
    setCardMap(materials.face, cache.request(card.id, "face"));
    setCardMap(materials.back, cache.request(card.id, "back"));

    // Lift (0 in the sleeve, 1 in front of the camera) and, under reduced motion, the fade.
    if (reducedMotion) {
      m.lift.x = 1;
      const wantSide = state.flipped && inspecting ? 1 : 0;
      // Fade out, swap sides while invisible, fade back in.
      const visibleGoal = inspecting && m.side === wantSide ? 1 : 0;
      const step = delta / (FADE_S / (inspecting ? 2 : 1));
      m.fade = visibleGoal > m.fade ? Math.min(1, m.fade + step) : Math.max(0, m.fade - step);
      if (m.fade === 0 && m.side !== wantSide) m.side = wantSide;
      m.flip.x = m.side * Math.PI;
    } else {
      springStep(m.lift, inspecting ? 1 : 0, delta, LIFT_STIFFNESS);
      springStep(m.flip, inspecting && state.flipped ? Math.PI : 0, delta, FLIP_STIFFNESS);
      m.fade = 1;
    }
    const home = !inspecting && (reducedMotion ? m.fade <= 0 : m.lift.x < 0.004);
    // Card captures wait while the card is moving (cards/cardsContext.tsx).
    const flipGoal = inspecting && state.flipped ? Math.PI : 0;
    store.setInspectorMoving(
      !home &&
        (reducedMotion
          ? m.fade > 0 && m.fade < 1
          : Math.abs((inspecting ? 1 : 0) - m.lift.x) > 0.005 ||
            Math.abs(flipGoal - m.flip.x) > 0.01 ||
            Math.abs(m.lift.v) + Math.abs(m.flip.v) > 0.05),
    );
    if (home) {
      if (!m.done) {
        m.done = true;
        store.clearOut(card.id);
        setShown(null);
      }
      el.visible = false;
      return;
    }
    el.visible = true;

    // Where it floats: camera space -> world.
    if (!m.placed) {
      m.placed = true;
      follow(m.offX, goal.offsetX, delta, true);
      follow(m.offY, goal.offsetY, delta, true);
      follow(m.dist, goal.distance, delta, true);
    }
    follow(m.offX, goal.offsetX, delta, reducedMotion);
    follow(m.offY, goal.offsetY, delta, reducedMotion);
    follow(m.dist, goal.distance, delta, reducedMotion);
    const tiltOn = !reducedMotion && inspecting;
    const k = Math.min(1, delta * 6);
    m.tiltX += ((tiltOn ? -pointer.y * TILT_X : 0) - m.tiltX) * k;
    m.tiltY += ((tiltOn ? pointer.x * TILT_Y : 0) - m.tiltY) * k;
    m.local.set(m.offX.x, m.offY.x, -m.dist.x).applyQuaternion(camera.quaternion);
    m.to.copy(camera.position).add(m.local);
    m.euler.set(m.tiltX, m.tiltY + m.flip.x, 0);
    m.toQ.copy(camera.quaternion).multiply(m.tilt.setFromEuler(m.euler));

    // From its sleeve when that is on screen; otherwise it just fades.
    const slot = store.slots.get(card.id);
    const t = ease(Math.min(1, Math.max(0, m.lift.x)));
    if (slot && isShown(slot.parent) && !reducedMotion) {
      slot.updateWorldMatrix(true, false);
      slot.matrixWorld.decompose(m.from, m.fromQ, m.fromS);
      el.position.lerpVectors(m.from, m.to, t);
      el.quaternion.slerpQuaternions(m.fromQ, m.toQ, t);
      setCardOpacity(materials, 1);
    } else {
      el.position.copy(m.to);
      el.quaternion.copy(m.toQ);
      setCardOpacity(materials, reducedMotion ? m.fade : t);
    }
    // The pointer (and the view angle, in the shader) drive the foil.
    setFoilDrive(materials.face, 1.15, pointer.x, pointer.y);

    // The dimmed backdrop sits just behind the card, filling the view.
    const b = backdrop.current;
    if (b) {
      const d = m.dist.x + 0.6;
      const h = 2 * d * Math.tan(((camera.fov / 2) * Math.PI) / 180) * 1.4;
      m.local.set(0, 0, -d).applyQuaternion(camera.quaternion);
      b.position.copy(camera.position).add(m.local);
      b.quaternion.copy(camera.quaternion);
      b.scale.set(h * camera.aspect, h, 1);
      (b.material as MeshBasicMaterial).opacity = DIM * (reducedMotion ? m.fade : t);
    }
  });

  if (!card) return null;
  // Once released, the card and backdrop let the pointer through while they fade or fly home.
  const onCard = (e: ThreeEvent<MouseEvent>) => {
    if (state.inspecting !== card.id) return;
    e.stopPropagation();
    if (e.delta <= CLICK_SLOP_PX) dispatch({ type: "flip" });
  };
  const onBackdrop = (e: ThreeEvent<MouseEvent>) => {
    if (state.inspecting === null) return;
    e.stopPropagation();
    if (e.delta <= CLICK_SLOP_PX) dispatch({ type: "release" });
  };
  const block = (e: ThreeEvent<PointerEvent>) => {
    if (state.inspecting !== null) e.stopPropagation();
  };

  return (
    <>
      <mesh
        ref={backdrop}
        geometry={parts.geometry}
        material={parts.dim}
        renderOrder={10}
        onClick={onBackdrop}
        onPointerDown={block}
        onPointerOver={block}
      />
      <CardMesh
        ref={mesh}
        materials={materials}
        cardId={card.id}
        visible={false}
        renderOrder={11}
        onClick={onCard}
        onPointerOver={(e) => {
          if (state.inspecting === null) return;
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      />
    </>
  );
}

/** HTML controls while a card is inspected: previous / flip / back to binder / next. */
export function InspectorControls() {
  const { state, dispatch } = useBinder();
  const order = useCardOrder();
  const flipButton = useRef<HTMLButtonElement>(null);
  const card = state.inspecting ? cardById.get(state.inspecting) : undefined;
  const at = state.inspecting ? order.indexOf(state.inspecting) : -1;

  // Focus moves here when a card is picked up (its focus button is gone).
  useEffect(() => {
    flipButton.current?.focus({ preventScroll: true });
  }, []);

  if (!card) return null;
  const noPrev = at <= 0;
  const noNext = at === -1 || at >= order.length - 1;
  return (
    <div className="binder-inspect" role="group" aria-label="Inspected card">
      <button
        type="button"
        aria-label="Previous card"
        aria-disabled={noPrev}
        onClick={() => !noPrev && dispatch({ type: "inspectNeighbor", dir: -1 })}
      >
        ←
      </button>
      <button
        ref={flipButton}
        type="button"
        aria-controls={DETAILS_ID}
        aria-expanded={state.flipped}
        onClick={() => dispatch({ type: "flip" })}
      >
        {state.flipped ? "Flip back" : "Flip card"}
      </button>
      <button type="button" onClick={() => dispatch({ type: "release" })}>
        Back to binder
      </button>
      <button
        type="button"
        aria-label="Next card"
        aria-disabled={noNext}
        onClick={() => !noNext && dispatch({ type: "inspectNeighbor", dir: 1 })}
      >
        →
      </button>
      {/* Reachable without flipping the card. */}
      <CardLinks links={card.links} />
    </div>
  );
}

/**
 * A flipped card's full details: every bullet (the texture on the card's
 * back may have had to shorten them), as readable, selectable text in a
 * focusable (scrollable) region beside the card, below it on portrait
 * screens.
 */
export function CardDetails() {
  const { state } = useBinder();
  const card = state.inspecting && state.flipped ? cardById.get(state.inspecting) : undefined;
  if (!card) return null;
  return (
    <section id={DETAILS_ID} className="binder-details" aria-label={`${card.role} details`} tabIndex={0}>
      <p className="binder-details-meta">
        {card.dates} · {card.location}
      </p>
      <h2>{card.role}</h2>
      <p className="binder-details-org">{card.org}</p>
      <ul>
        {card.bullets.map((b, i) => (
          <li key={i}>{b}</li>
        ))}
      </ul>
      <p className="binder-details-stack">{card.stack.join(", ")}</p>
      {card.links && (
        <p className="binder-details-links">
          <CardLinks links={card.links} />
        </p>
      )}
    </section>
  );
}
