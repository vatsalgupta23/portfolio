"use client";

import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { sectionsWithPages, type Section } from "./layout";
import { SECTION_LABEL } from "./pageTurn";
import { cssFont, fontsReady, PALETTE } from "./pageTextures";
import { currentSection } from "./state";
import { useBinder } from "./useBinder";

const TAB_COLOR: Record<Section, string> = {
  about: PALETTE.accent2,
  experience: PALETTE.accent,
  projects: "#3d5a47",
  contact: PALETTE.ink,
};

/** Tab size (x sticks out past the fore-edge, z along the page height). */
const TAB = { w: 0.3, h: 0.6, gap: 0.08 };

function drawTab(canvas: HTMLCanvasElement, section: Section) {
  const g = canvas.getContext("2d");
  if (!g) return;
  g.fillStyle = TAB_COLOR[section];
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.save();
  // Reads bottom-to-top along the tab, like a divider label.
  g.translate(canvas.width / 2 + 10, canvas.height / 2);
  g.rotate(-Math.PI / 2);
  g.fillStyle = PALETTE.paper;
  g.font = `600 34px ${cssFont("--font-mono-face", "monospace")}`;
  g.textAlign = "center";
  g.fillText(SECTION_LABEL[section].toUpperCase(), 0, 0);
  g.restore();
}

function useTabTexture(section: Section) {
  const tex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 256;
    drawTab(canvas, section);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [section]);
  useEffect(() => {
    let live = true;
    void fontsReady().then(() => {
      if (!live) return;
      drawTab(tex.image as HTMLCanvasElement, section);
      tex.needsUpdate = true;
    });
    return () => {
      live = false;
      tex.dispose();
    };
  }, [tex, section]);
  return tex;
}

function Tab3D({ section, z, active, edge, y }: { section: Section; z: number; active: boolean; edge: number; y: number }) {
  const { dispatch } = useBinder();
  const map = useTabTexture(section);
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    dispatch({ type: "goto", section });
  };
  return (
    <mesh
      position={[edge + TAB.w / 2 - 0.08 + (active ? 0.05 : 0), y, z]}
      rotation-x={-Math.PI / 2}
      onClick={onClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    >
      <planeGeometry args={[TAB.w, TAB.h]} />
      <meshStandardMaterial map={map} roughness={0.8} />
    </mesh>
  );
}

/** Divider tabs on the binder's fore-edge, one per section that has pages. */
export function Tabs({ edge, y }: { edge: number; y: number }) {
  const { state, spreads } = useBinder();
  const sections = useMemo(() => sectionsWithPages(spreads), [spreads]);
  const active = state.open ? currentSection(state, spreads) : null;
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );
  const span = sections.length * TAB.h + (sections.length - 1) * TAB.gap;
  return (
    <group>
      {sections.map((s, i) => (
        <Tab3D
          key={s}
          section={s}
          z={-span / 2 + TAB.h / 2 + i * (TAB.h + TAB.gap)}
          active={s === active}
          edge={edge}
          y={y}
        />
      ))}
    </group>
  );
}

/** The same tabs as real buttons over the canvas (keyboard and screen readers). */
export function TabButtons() {
  const { state, spreads, dispatch } = useBinder();
  const sections = useMemo(() => sectionsWithPages(spreads), [spreads]);
  const active = state.open ? currentSection(state, spreads) : null;
  // While a card is out the tabs do nothing (and would sit under the card controls on phones).
  if (state.inspecting !== null) return null;
  return (
    <nav aria-label="Binder sections" className="binder-tabs">
      {sections.map((s) => (
        <button
          key={s}
          type="button"
          aria-label={SECTION_LABEL[s]}
          aria-current={s === active ? "true" : undefined}
          style={{ ["--tab" as string]: TAB_COLOR[s] }}
          onClick={() => dispatch({ type: "goto", section: s })}
        >
          {SECTION_LABEL[s]}
        </button>
      ))}
    </nav>
  );
}
