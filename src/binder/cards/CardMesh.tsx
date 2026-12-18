"use client";

import { useEffect, useState, type Ref } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { BoxGeometry, MeshBasicMaterial, type Material, type Mesh, type Object3D } from "three";
import { experience, projects, type CardData } from "@/data/resume";
import { TYPE_COLORS } from "@/components/TypeIcon";
import { createCardMaterial, foilConfig, setCardLook, type CardMaterial } from "./foil";
import { CARD } from "./geometry";

/** Every experience and project card, by id. */
export const cardById: ReadonlyMap<string, CardData> = new Map([...experience, ...projects].map((c) => [c.id, c]));

/**
 * True when an object and all its ancestors are visible. Raycasting (and so
 * R3F's pointer events) ignores visibility, so hidden cards must check.
 */
export function isShown(object: Object3D | null): boolean {
  for (let o = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

let geometry: BoxGeometry | null = null;

/**
 * One thin box shared by every card. BoxGeometry's material groups are
 * +x, -x, +y, -y (edges), +z (face) and -z (back); the back's uvs read
 * correctly from behind, which is how it's seen once flipped.
 */
function cardGeometry(): BoxGeometry {
  geometry ??= new BoxGeometry(CARD.width, CARD.height, CARD.thickness);
  return geometry;
}

export type CardMaterials = {
  face: CardMaterial;
  back: CardMaterial;
  edge: MeshBasicMaterial;
  /** In BoxGeometry group order. */
  all: Material[];
};

/**
 * A card's three materials (face with foil, back, edges), created once per
 * mounted card and disposed with it. `fadeable` ones blend (the inspected
 * card fades under reduced motion); in-sleeve cards stay opaque.
 */
export function useCardMaterials(fadeable: boolean): CardMaterials {
  const [materials] = useState<CardMaterials>(() => {
    const face = createCardMaterial({ fadeable });
    const back = createCardMaterial({ fadeable });
    const edge = new MeshBasicMaterial({ color: "#d8d2c4", transparent: fadeable, toneMapped: false });
    return { face, back, edge, all: [edge, edge, edge, edge, face, back] };
  });
  useEffect(
    () => () => {
      materials.face.dispose();
      materials.back.dispose();
      materials.edge.dispose();
    },
    [materials],
  );
  return materials;
}

/** Points a card's materials at a card: its type colour and rarity foil (textures are set per frame). */
export function applyCard(materials: CardMaterials, card: CardData) {
  const color = TYPE_COLORS[card.type].light;
  setCardLook(materials.face, color, foilConfig(card.rarity));
  setCardLook(materials.back, color, null);
  materials.edge.color.set(card.rarity === "Ultra Rare" ? "#d9a628" : "#c9cfdb");
}

export function setCardOpacity(materials: CardMaterials, opacity: number) {
  materials.face.uniforms.uOpacity.value = opacity;
  materials.back.uniforms.uOpacity.value = opacity;
  materials.edge.opacity = opacity;
}

type CardMeshProps = {
  ref?: Ref<Mesh>;
  materials: CardMaterials;
  cardId: string;
  visible?: boolean;
  renderOrder?: number;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  onPointerOver?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void;
};

/**
 * A card: a thin box, face (+z) with the face texture under the foil, back
 * (-z) with the back texture. `userData.cardId` lets page hit areas tell a
 * press on a card from a press on bare paper.
 */
export function CardMesh({ ref, materials, cardId, visible = true, renderOrder = 0, ...handlers }: CardMeshProps) {
  return (
    <mesh
      ref={ref}
      geometry={cardGeometry()}
      material={materials.all}
      visible={visible}
      renderOrder={renderOrder}
      userData={{ cardId }}
      {...handlers}
    />
  );
}
