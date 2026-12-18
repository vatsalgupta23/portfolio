"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { CanvasTexture, SRGBColorSpace, type Group, type Ray, type Texture } from "three";
import { profile } from "@/data/resume";
import type { PageContent } from "./layout";
import { PAGE, Page } from "./Page";
import { cssFont, disposePageTextures, fontsReady, PALETTE, placeholderPage } from "./pageTextures";
import { dragTurn, resting, springStep, turnPlan, type Side } from "./pageTurn";
import { pagesInOrder } from "./layout";
import type { Mode } from "./state";
import { Tabs } from "./Tabs";
import { useBinder } from "./useBinder";
import { isShown } from "./cards/CardMesh";
import { useCards } from "./cards/cardsContext";
import { SleevePage } from "./cards/SleevePage";
import { PageLinks } from "./pages/LinkHotspot";

/** Padded covers (Poster.tsx paints the same green). */
const COVER = { width: 2.14, depth: 2.98, thickness: 0.07, color: "#2f4a3c", spine: "#1f3329", ink: "#e9dcc2" };
/** Thickness of the paper block on each side. */
const BLOCK = 0.035;
/** Height of the spine pivot: pages and the front cover hinge here. */
const PIVOT = COVER.thickness + BLOCK;
const RING_Z = [-0.95, 0, 0.95];

/** Cover hinge spring (≈ 0.9 s to settle) and page-turn springs (1/s²). */
const OPEN_STIFFNESS = 40;
const TURN_STIFFNESS = 70;
/** Quick flips while jumping several pages (tabs). */
const RUSH_STIFFNESS = 280;
/** Pointer travel (scene units) before a press on a page becomes a drag. */
const DRAG_SLOP = 0.06;

function drawCover(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const { width: w, height: h } = canvas;
  g.clearRect(0, 0, w, h);
  const embossed = (draw: () => void) => {
    // Pressed into the padding: dark lower edge, light upper edge, then the ink.
    g.save();
    g.translate(3, 3);
    g.globalAlpha = 0.45;
    g.fillStyle = g.strokeStyle = "#0e1813";
    draw();
    g.translate(-5, -5);
    g.globalAlpha = 0.2;
    g.fillStyle = g.strokeStyle = "#ffffff";
    draw();
    g.restore();
    g.fillStyle = g.strokeStyle = COVER.ink;
    draw();
  };
  // Stitched frame.
  g.lineWidth = 4;
  g.setLineDash([18, 12]);
  embossed(() => g.strokeRect(56, 56, w - 112, h - 112));
  g.setLineDash([]);
  // Emblem: a ring with the monogram.
  const initials = profile.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("");
  g.lineWidth = 6;
  embossed(() => {
    g.beginPath();
    g.arc(w / 2, h * 0.3, 92, 0, Math.PI * 2);
    g.stroke();
  });
  g.textAlign = "center";
  g.font = `600 84px ${cssFont("--font-serif", "serif")}`;
  embossed(() => g.fillText(initials, w / 2, h * 0.3 + 30));
  g.font = `600 104px ${cssFont("--font-serif", "serif")}`;
  embossed(() => g.fillText(profile.name, w / 2, h * 0.56));
  g.font = `500 34px ${cssFont("--font-mono-face", "monospace")}`;
  embossed(() => g.fillText("COMPUTER SCIENCE · MICHIGAN STATE", w / 2, h * 0.63));
}

function useCoverTexture() {
  const tex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = Math.round((1024 * COVER.depth) / COVER.width);
    drawCover(canvas);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    // The decal sits on the cover's underside while open; it reads upright once flipped shut.
    t.center.set(0.5, 0.5);
    t.rotation = Math.PI;
    return t;
  }, []);
  useEffect(() => {
    let live = true;
    void fontsReady().then(() => {
      if (!live) return;
      drawCover(tex.image as HTMLCanvasElement);
      tex.needsUpdate = true;
    });
    return () => {
      live = false;
      tex.dispose();
    };
  }, [tex]);
  return tex;
}

type View = { shown: number; dir: 0 | 1 | -1; mode: Mode };
type Drag = {
  /** The page pressed. */
  side: Side;
  startX: number;
  /** Pressed on the outer half (a click there turns the page). */
  outer: boolean;
  /** Pressed on a card: a click inspects it (the card's own handler); a drag swipes. */
  onCard: boolean;
  canNext: boolean;
  canPrev: boolean;
  /** Set once the pointer has travelled: which way it turns, and how. */
  dir: 0 | 1 | -1;
  /** "edge": the page edge follows the pointer; "swipe": single-mode back-swipe, by distance. */
  kind: "edge" | "swipe";
  active: boolean;
  t: number;
};

/**
 * True when the press's nearest hit is a card or a printed link lying on the
 * page (not bare paper): a click there is theirs, only a drag turns the page.
 */
function pressedCard(e: ThreeEvent<PointerEvent>): boolean {
  for (const hit of e.intersections) {
    if (hit.distance >= e.distance) return false;
    const { cardId, linkId } = hit.object.userData;
    if ((cardId !== undefined || linkId !== undefined) && isShown(hit.object)) return true;
  }
  return false;
}

/** x where a pointer ray meets the page plane, in binder space. */
function rayX(ray: Ray, groupX: number): number {
  const dy = ray.direction.y;
  if (Math.abs(dy) < 1e-6) return ray.origin.x - groupX;
  const t = (PIVOT - ray.origin.y) / dy;
  return ray.origin.x + ray.direction.x * t - groupX;
}

/**
 * The ring binder: padded covers with an embossed name, three rings, the
 * pages (one curling leaf while a turn is in flight), the cards in their
 * sleeves on the pages at rest, and divider tabs. All motion is
 * spring-driven in useFrame from refs; React re-renders only when a turn
 * starts or lands.
 */
export function Binder({
  reducedMotion,
  renderPage: renderPageProp,
}: {
  reducedMotion: boolean;
  /** Page art; defaults to the card-printing art from <CardsProvider>, else placeholders. */
  renderPage?: (content: PageContent | null) => Texture;
}) {
  const { state, spreads, dispatch } = useBinder();
  const cards = useCards();
  const renderPage = renderPageProp ?? cards?.renderPage ?? placeholderPage;
  const lastIndex = (state.mode === "spread" ? spreads.length : pagesInOrder(spreads).length) - 1;
  const [view, setView] = useState<View>({ shown: state.index, dir: 0, mode: state.mode });
  const pending = useRef(false);
  useEffect(() => {
    pending.current = false;
  }, [view]);
  useEffect(
    () => () => {
      disposePageTextures();
      document.body.style.cursor = "";
    },
    [],
  );

  const group = useRef<Group>(null);
  const hinge = useRef<Group>(null);
  const open = useRef({ x: 0, v: 0 });
  const turn = useRef({ x: 0, v: 0 });
  /** Read by <Page> every frame through the getters below. */
  const coverTurn = useRef(1);
  const leafTurn = useRef(0);
  const getCoverTurn = () => coverTurn.current;
  const getLeafTurn = () => leafTurn.current;
  const drag = useRef<Drag | null>(null);
  const coverMap = useCoverTexture();

  const update = (next: View) => {
    pending.current = true;
    setView(next);
  };

  useFrame((_, delta) => {
    // Cover hinge and centring (the closed binder sits in the middle of the desk).
    const o = open.current;
    const goalOpen = state.open ? 1 : 0;
    if (reducedMotion) {
      o.x = goalOpen;
      o.v = 0;
    } else springStep(o, goalOpen, delta, OPEN_STIFFNESS);
    const opened = Math.min(1, Math.max(0, o.x));
    coverTurn.current = 1 - opened;
    if (hinge.current) hinge.current.rotation.z = -Math.PI * (1 - opened);
    if (group.current) {
      group.current.position.x = state.mode === "single" ? -PAGE.width / 2 : (-COVER.width / 2) * (1 - opened);
    }

    // Card captures wait for the binder to be still (cards/cardsContext.tsx).
    cards?.store.setResting(
      state.open && opened > 0.999 && view.dir === 0 && state.index === view.shown && view.mode === state.mode,
      performance.now(),
    );

    if (pending.current) return;
    if (view.mode !== state.mode) {
      turn.current.x = leafTurn.current = 0;
      update({ shown: state.index, dir: 0, mode: state.mode });
      return;
    }
    const t = turn.current;
    if (view.dir === 0) {
      if (state.index === view.shown || opened < 0.9) return;
      if (reducedMotion) {
        update({ ...view, shown: state.index });
        return;
      }
      t.x = t.v = 0;
      update({ ...view, dir: state.index > view.shown ? 1 : -1 });
      return;
    }
    const d = drag.current;
    if (d?.active) {
      t.x = d.t;
      t.v = 0;
    } else {
      const toward = Math.sign(state.index - view.shown) === view.dir;
      const steps = Math.abs(state.index - view.shown);
      springStep(t, toward ? 1 : 0, delta, steps > 1 ? RUSH_STIFFNESS : TURN_STIFFNESS);
      if (toward && t.x > 0.995) {
        t.x = t.v = 0;
        leafTurn.current = 0;
        update({ ...view, shown: view.shown + view.dir, dir: 0 });
        return;
      }
      if (!toward && t.x < 0.005) {
        t.x = t.v = 0;
        leafTurn.current = 0;
        update({ ...view, dir: 0 });
        return;
      }
    }
    leafTurn.current = t.x;
  });

  // Drag a page by its outer half (the edge follows the pointer); in single
  // mode a rightward swipe on the visible page turns back. A press that
  // doesn't travel is a click: on the outer half it turns the page.
  //
  // A press on a card (they lie above these hit areas) is left to the card:
  // it inspects on click. Only if the pointer travels does it become a
  // swipe that turns the page, so cards don't block turning on phones.
  const pageDown = (side: Side, e: ThreeEvent<PointerEvent>) => {
    if (!state.open || state.inspecting !== null || view.dir !== 0 || state.index !== view.shown) return;
    const x = e.point.x - (group.current?.position.x ?? 0);
    const onCard = pressedCard(e);
    const outer = !onCard && (side === "right" ? x >= PAGE.width / 2 : x <= -PAGE.width / 2);
    const canNext = side === "right" && (outer || onCard) && state.index < lastIndex;
    const canPrev = state.index > 0 && (side === "left" ? outer || onCard : view.mode === "single");
    if (!canNext && !canPrev) return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { side, startX: x, outer, onCard, canNext, canPrev, dir: 0, kind: "edge", active: false, t: 0 };
  };
  const onRightDown = (e: ThreeEvent<PointerEvent>) => pageDown("right", e);
  const onLeftDown = (e: ThreeEvent<PointerEvent>) => pageDown("left", e);
  const onPageMove = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (!d) return;
    const x = rayX(e.ray, group.current?.position.x ?? 0);
    const dx = x - d.startX;
    if (!d.active) {
      if (reducedMotion || Math.abs(dx) < DRAG_SLOP) return;
      if (dx < 0 && d.canNext) {
        d.dir = 1;
        d.kind = d.onCard ? "swipe" : "edge";
      } else if (dx > 0 && d.canPrev) {
        d.dir = -1;
        d.kind = d.side === "left" && !d.onCard ? "edge" : "swipe";
      } else return;
      d.active = true;
      turn.current.x = turn.current.v = 0;
      update({ ...view, dir: d.dir });
    }
    d.t =
      d.kind === "swipe"
        ? Math.min(1, Math.max(0, (d.dir * -dx) / (1.2 * PAGE.width)))
        : dragTurn(x, PAGE.width, d.dir === 1 ? "right" : "left");
  };
  const onPageUp = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    if (!d.active) {
      // A click on the outer half turns that page.
      if (d.outer && d.side === "right" && d.canNext) dispatch({ type: "next" });
      else if (d.outer && d.side === "left" && d.canPrev) dispatch({ type: "prev" });
      return;
    }
    // Released past halfway completes the turn; otherwise it springs back.
    if (d.t > 0.5) dispatch({ type: d.dir === 1 ? "next" : "prev" });
  };
  const onPageCancel = () => {
    drag.current = null;
  };

  const rest = resting(spreads, view.mode, view.shown);
  const cardsShown = () => view.dir === 0 && view.mode === state.mode && coverTurn.current < 0.01;
  const plan = view.dir === 0 ? null : turnPlan(spreads, view.mode, view.shown, view.dir);
  const left = plan ? plan.left : rest.left;
  const right = plan ? plan.right : rest.right;

  return (
    <group ref={group} name="binder">
      {/* Back cover, spine strip and the right-hand paper block. */}
      <RoundedBox
        args={[COVER.width, COVER.thickness, COVER.depth]}
        radius={0.03}
        smoothness={3}
        position={[COVER.width / 2, COVER.thickness / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={COVER.color} roughness={0.92} />
      </RoundedBox>
      <mesh position={[0, COVER.thickness * 0.3, 0]} receiveShadow>
        <boxGeometry args={[0.18, COVER.thickness * 0.6, COVER.depth - 0.02]} />
        <meshStandardMaterial color={COVER.spine} roughness={0.95} />
      </mesh>
      <mesh position={[PAGE.width / 2 + 0.02, COVER.thickness + BLOCK / 2, 0]}>
        <boxGeometry args={[PAGE.width - 0.04, BLOCK, PAGE.height]} />
        <meshStandardMaterial color={PALETTE.paper2} roughness={1} />
      </mesh>

      {/* Front cover with its paper block, hinged at the spine. */}
      <group ref={hinge} position={[0, PIVOT, 0]} rotation-z={-Math.PI}>
        <RoundedBox
          args={[COVER.width, COVER.thickness, COVER.depth]}
          radius={0.03}
          smoothness={3}
          position={[-COVER.width / 2, -BLOCK - COVER.thickness / 2, 0]}
          castShadow
          receiveShadow
          onClick={(e) => {
            if (state.open) return;
            e.stopPropagation();
            dispatch({ type: "open" });
          }}
          onPointerOver={() => {
            if (!state.open) document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "";
          }}
        >
          <meshStandardMaterial color={COVER.color} roughness={0.92} />
        </RoundedBox>
        <mesh position={[-COVER.width / 2, -BLOCK - COVER.thickness - 0.002, 0]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[COVER.width - 0.06, COVER.depth - 0.06]} />
          <meshStandardMaterial map={coverMap} transparent roughness={0.9} depthWrite={false} />
        </mesh>
        <mesh position={[-PAGE.width / 2 - 0.02, -BLOCK / 2, 0]}>
          <boxGeometry args={[PAGE.width - 0.04, BLOCK, PAGE.height]} />
          <meshStandardMaterial color={PALETTE.paper2} roughness={1} />
        </mesh>
      </group>

      {/* Rings. */}
      {RING_Z.map((z) => (
        <mesh key={z} position={[0, PIVOT, z]} castShadow>
          <torusGeometry args={[0.13, 0.018, 10, 36]} />
          <meshStandardMaterial color="#c4beb1" metalness={0.55} roughness={0.32} />
        </mesh>
      ))}

      {/* Pages. The left one rides the cover open (turning = 1 - open). */}
      <Page
        content={left}
        side="left"
        turning={getCoverTurn}
        curl={0}
        y={PIVOT + 0.002}
        fade={reducedMotion}
        renderPage={renderPage}
      />
      <Page content={right} side="right" turning={0} y={PIVOT + 0.002} fade={reducedMotion} renderPage={renderPage} />
      {/* The turning leaf stays mounted (no geometry/material upload or shader
          compile mid-turn); it's shown and given its pages when a turn starts. */}
      <Page
        content={plan?.leaf.front ?? null}
        back={plan?.leaf.back ?? null}
        side={plan?.leaf.side ?? "right"}
        turning={getLeafTurn}
        y={PIVOT + 0.006}
        visible={plan !== null}
        renderPage={renderPage}
      />

      {/* Cards in sleeves on the pages at rest (hidden while a page turns or the cover moves). */}
      <SleevePage content={rest.left} side="left" y={PIVOT} shown={cardsShown} reducedMotion={reducedMotion} />
      <SleevePage content={rest.right} side="right" y={PIVOT} shown={cardsShown} reducedMotion={reducedMotion} />
      {/* Printed links on the text pages at rest (above the hit areas, like the cards). */}
      <PageLinks content={rest.left} side="left" y={PIVOT} shown={cardsShown} reducedMotion={reducedMotion} />
      <PageLinks content={rest.right} side="right" y={PIVOT} shown={cardsShown} reducedMotion={reducedMotion} />

      {/* Invisible hit areas for pressing and dragging pages (below the cards). */}
      <mesh position={[PAGE.width / 2, PIVOT + 0.01, 0]} rotation-x={-Math.PI / 2} 
        onPointerDown={onRightDown}
        onPointerMove={onPageMove}
        onPointerUp={onPageUp}
        onPointerCancel={onPageCancel}
      >
        <planeGeometry args={[PAGE.width, PAGE.height]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <mesh position={[-PAGE.width / 2, PIVOT + 0.01, 0]} rotation-x={-Math.PI / 2} 
        onPointerDown={onLeftDown}
        onPointerMove={onPageMove}
        onPointerUp={onPageUp}
        onPointerCancel={onPageCancel}
      >
        <planeGeometry args={[PAGE.width, PAGE.height]} />
        <meshBasicMaterial visible={false} />
      </mesh>

      {/* Phones (single mode) use the HTML tab bar instead; 3D tabs would sit at the screen edge. */}
      {view.mode === "spread" && <Tabs edge={COVER.width} y={COVER.thickness + BLOCK * 0.6} />}
    </group>
  );
}
