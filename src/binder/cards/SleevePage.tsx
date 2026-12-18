"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { MeshBasicMaterial, PlaneGeometry, type Group, type Mesh, type ShaderMaterial } from "three";
import type { PageContent } from "../layout";
import { PALETTE } from "../pageTextures";
import type { Side } from "../pageTurn";
import { useBinder } from "../useBinder";
import { applyCard, CardMesh, cardById, isShown, setCardOpacity, useCardMaterials } from "./CardMesh";
import { useCards } from "./cardsContext";
import { createRingMaterial, createSleeveMaterial, RING_SIZE, setCardMap, setFoilDrive } from "./foil";
import { CARD, SLEEVE, slotCenter, SLOT_COUNT } from "./geometry";

/** Heights above the page surface (the spine pivot). Page hit areas are at +0.01: cards sit above them. */
const LAYER = { backing: 0.011, card: 0.014, ring: 0.0175, sleeve: 0.019 } as const;
/** Hover: the card slides this share of its height out of the top of its sleeve. */
const SLIDE = 0.04;
/** Pointer travel (CSS px) past which a press on a card was a drag, not a click. */
const CLICK_SLOP_PX = 6;
const FLAT = -Math.PI / 2;

/** Shared by every sleeve of a page. */
function useSleeveParts() {
  const [parts] = useState(() => ({
    sleeve: createSleeveMaterial(),
    ring: createRingMaterial(),
    backing: new MeshBasicMaterial({ color: PALETTE.paper2, toneMapped: false }),
    sleeveGeometry: new PlaneGeometry(SLEEVE.width, SLEEVE.height),
    ringGeometry: new PlaneGeometry(RING_SIZE.width, RING_SIZE.height),
  }));
  useEffect(
    () => () => {
      parts.sleeve.dispose();
      parts.ring.dispose();
      parts.backing.dispose();
      parts.sleeveGeometry.dispose();
      parts.ringGeometry.dispose();
    },
    [parts],
  );
  return parts;
}

type Parts = ReturnType<typeof useSleeveParts>;

function Slot({
  side,
  index,
  cardId,
  parts,
  reducedMotion,
}: {
  side: Side;
  index: number;
  cardId: string | null;
  parts: Parts;
  reducedMotion: boolean;
}) {
  const { state, dispatch } = useBinder();
  const cards = useCards();
  const materials = useCardMaterials(false);
  const mesh = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  const slide = useRef(0);
  const card = cardId ? cardById.get(cardId) : undefined;
  const { x, z } = slotCenter(side, index);

  useEffect(() => {
    if (card) {
      applyCard(materials, card);
      setCardOpacity(materials, 1);
    }
  }, [card, materials]);

  // Registered while it lies here, for the focus layer and the inspector.
  useEffect(() => {
    const el = mesh.current;
    if (!cards || !cardId || !el) return;
    cards.store.slots.set(cardId, el);
    return () => {
      if (cards.store.slots.get(cardId) === el) cards.store.slots.delete(cardId);
    };
  }, [cards, cardId]);

  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m || !card || !cards) return;
    const { store, cache } = cards;
    setCardMap(materials.face, cache.request(card.id, "face"));
    const out = store.out === card.id;
    const lifted = !out && state.inspecting === null && (store.hovered === card.id || store.focused === card.id);
    const goal = lifted ? 1 : 0;
    // Reduced motion: no slide, only the foil brightens.
    slide.current = reducedMotion ? 0 : slide.current + (goal - slide.current) * Math.min(1, delta * 10);
    // The card's local +y runs up the page (its group lies flat).
    m.position.y = slide.current * SLIDE * CARD.height;
    m.visible = !out;
    setFoilDrive(materials.face, 0.8 + 0.45 * (reducedMotion ? goal : slide.current));
    if (ring.current) {
      ring.current.visible = !out && store.focused === card.id;
      ring.current.position.y = m.position.y;
    }
  });

  if (!card) return null;
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!state.open || state.inspecting !== null || e.delta > CLICK_SLOP_PX || !isShown(e.object)) return;
    e.stopPropagation();
    dispatch({ type: "inspect", cardId: card.id });
  };
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    if (!cards || state.inspecting !== null || !isShown(e.object)) return;
    e.stopPropagation();
    cards.store.setHovered(card.id);
    document.body.style.cursor = "pointer";
  };
  const onOut = () => {
    cards?.store.clearHovered(card.id);
    document.body.style.cursor = "";
  };

  return (
    <group position={[x, 0, z]}>
      {/* Paper-coloured sleeve back: hides the card printed in the page art beneath. */}
      <mesh geometry={parts.sleeveGeometry} material={parts.backing} rotation-x={FLAT} position-y={LAYER.backing} />
      <group position-y={LAYER.card} rotation-x={FLAT}>
        <CardMesh
          ref={mesh}
          materials={materials}
          cardId={card.id}
          onClick={onClick}
          onPointerOver={onOver}
          onPointerOut={onOut}
        />
      </group>
      <group position-y={LAYER.ring} rotation-x={FLAT}>
        <mesh ref={ring} geometry={parts.ringGeometry} material={parts.ring} visible={false} />
      </group>
      <mesh geometry={parts.sleeveGeometry} material={parts.sleeve as ShaderMaterial} rotation-x={FLAT} position-y={LAYER.sleeve} />
    </group>
  );
}

/**
 * A sleeve page at rest: 2 × 2 clear sleeves over 3D cards, lying on the
 * page whose art (with the same cards printed in) shows while it turns.
 * The four slots stay mounted (materials compiled once) and take whichever
 * cards the page holds. `shown` is read every frame: the cards hide while a
 * page turns or the cover is moving.
 */
export function SleevePage({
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
  const parts = useSleeveParts();
  const group = useRef<Group>(null);
  const ids = content?.kind === "sleeves" ? content.cardIds : [];

  useFrame(() => {
    if (!group.current) return;
    group.current.visible = ids.length > 0 && shown();
  });

  return (
    <group ref={group} position-y={y}>
      {Array.from({ length: SLOT_COUNT }, (_, i) => (
        <Slot key={i} side={side} index={i} cardId={ids[i] ?? null} parts={parts} reducedMotion={reducedMotion} />
      ))}
    </group>
  );
}
