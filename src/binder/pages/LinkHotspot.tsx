"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { MeshBasicMaterial, type Group, type Mesh } from "three";
import { isShown } from "../cards/CardMesh";
import type { PageContent } from "../layout";
import { PALETTE } from "../paper";
import type { Side } from "../pageTurn";
import { useBinder } from "../useBinder";
import { linkBox, pageLinks, type PageLink } from "./links";
import { openLink, useLinkStore } from "./linkStore";

/** Above the page hit areas (+0.01), like the cards: a press here is the link's. */
const HOTSPOT_Y = 0.012;
/** Pointer travel (CSS px) past which a press was a drag (a page swipe), not a click. */
const CLICK_SLOP_PX = 6;
/** Tint over the printed link while hovered or focused. */
const HIGHLIGHT = 0.14;

function setTint(material: MeshBasicMaterial, opacity: number) {
  material.opacity = opacity;
  // Not drawn at all while untinted.
  material.visible = opacity > 0.002;
}

/**
 * An invisible box over a printed link. Hovered (or its HTML mirror
 * focused) it tints the link; clicked it opens the URL in a new tab.
 * `userData.linkId` tells the page hit areas a press here isn't bare paper.
 */
export function LinkHotspot({ link, side, reducedMotion }: { link: PageLink; side: Side; reducedMotion: boolean }) {
  const { state } = useBinder();
  const store = useLinkStore();
  const mesh = useRef<Mesh>(null);
  const [material] = useState(
    () => new MeshBasicMaterial({ color: PALETTE.accent2, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
  );
  useEffect(() => () => material.dispose(), [material]);
  const box = linkBox(side, link.rect);

  useEffect(() => {
    const el = mesh.current;
    if (!el) return;
    store.meshes.set(link.id, el);
    return () => {
      if (store.meshes.get(link.id) === el) store.meshes.delete(link.id);
      if (store.hovered === link.id) {
        store.clearHovered(link.id);
        document.body.style.cursor = "";
      }
    };
  }, [store, link.id]);

  useFrame((_, delta) => {
    const lit = state.inspecting === null && (store.hovered === link.id || store.focused === link.id);
    const goal = lit ? HIGHLIGHT : 0;
    setTint(material, reducedMotion ? goal : material.opacity + (goal - material.opacity) * Math.min(1, delta * 12));
  });

  const usable = (e: ThreeEvent<PointerEvent | MouseEvent>) =>
    state.open && state.inspecting === null && isShown(e.object);

  return (
    <mesh
      ref={mesh}
      material={material}
      position={[box.x, HOTSPOT_Y, box.z]}
      rotation-x={-Math.PI / 2}
      userData={{ linkId: link.id, width: box.width, height: box.height }}
      onPointerOver={(e) => {
        if (!usable(e)) return;
        e.stopPropagation();
        store.setHovered(link.id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        store.clearHovered(link.id);
        document.body.style.cursor = "";
      }}
      onClick={(e) => {
        if (!usable(e) || e.delta > CLICK_SLOP_PX) return;
        e.stopPropagation();
        openLink(link.href);
      }}
    >
      <planeGeometry args={[box.width, box.height]} />
    </mesh>
  );
}

/**
 * The link hotspots of one page at rest (hidden, with the cards, while a page
 * turns or the cover moves: `shown` is read every frame).
 */
export function PageLinks({
  content,
  side,
  y,
  shown,
  reducedMotion,
}: {
  content: PageContent | null;
  side: Side;
  y: number;
  shown: () => boolean;
  reducedMotion: boolean;
}) {
  const group = useRef<Group>(null);
  const links = pageLinks(content);
  useFrame(() => {
    if (group.current) group.current.visible = links.length > 0 && shown();
  });
  return (
    <group ref={group} position-y={y}>
      {links.map((link) => (
        <LinkHotspot key={link.id} link={link} side={side} reducedMotion={reducedMotion} />
      ))}
    </group>
  );
}
