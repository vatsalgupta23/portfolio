"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Vector3, type IUniform, type Mesh, type PlaneGeometry, type ShaderMaterial, type Texture } from "three";
import type { PageContent } from "./layout";
import type { Side } from "./pageTurn";

/** Page size in scene units (x: spine → fore-edge, z: page height). */
export const PAGE = { width: 2, height: 2.8 } as const;

/** Segments along the page width: enough for a smooth curl, one draw call. */
const SEGMENTS = 24;

/** Curl amount: extra bend (radians across the page) at mid-turn. Must stay < 1 so the turn is monotonic. */
const CURL = 0.6;
/** How far the free edge lifts at mid-turn. */
const LIFT = 0.06;
/** Reduced motion: content swaps are crossfades of this length. */
export const FADE_S = 0.2;

/** Direction to the key light (Scene.tsx), in binder space. */
const LIGHT = new Vector3(-3.5, 7, 3).normalize();

const vertexShader = /* glsl */ `
uniform float uTurn;
uniform float uSide;
uniform float uCurl;
uniform float uLift;
uniform float uWidth;
varying vec2 vUv;
varying vec3 vNormal;

const float PI = 3.141592653589793;

void main() {
  // The flat plane runs x: -w/2..w/2, y: -h/2..h/2. s is the distance from the spine.
  float s = position.x + uWidth * 0.5;
  float t = clamp(uTurn, 0.0, 1.0);
  float bend = sin(PI * t);
  // Angle of the page at the spine: 0 lies flat to the right, PI flat to the left.
  float a = uSide > 0.0 ? PI * t : PI * (1.0 - t);
  // Constant curvature along the page, strongest mid-turn (bend radius shrinks),
  // with the free edge leading the turn.
  float k = uSide * uCurl * bend / uWidth;
  float phi = a + k * s;
  vec2 p = abs(k) < 1e-4
    ? s * vec2(cos(a), sin(a))
    : vec2(sin(phi) - sin(a), cos(a) - cos(phi)) / k;
  vec3 pos = vec3(p.x, p.y + uLift * bend * (s / uWidth), -position.y);
  vNormal = vec3(-sin(phi), cos(phi), 0.0);
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uRight;
uniform sampler2D uLeft;
uniform sampler2D uPrevRight;
uniform sampler2D uPrevLeft;
uniform float uMix;
uniform vec3 uLight;
varying vec2 vUv;
varying vec3 vNormal;

void main() {
  // Up-facing side while the page lies on the right shows uRight; the other
  // side (which faces up once turned to the left) shows uLeft, mirrored.
  bool front = gl_FrontFacing;
  vec2 uv = front ? vUv : vec2(1.0 - vUv.x, vUv.y);
  vec3 now = front ? texture2D(uRight, uv).rgb : texture2D(uLeft, uv).rgb;
  vec3 before = front ? texture2D(uPrevRight, uv).rgb : texture2D(uPrevLeft, uv).rgb;
  vec3 col = mix(before, now, uMix);
  vec3 n = normalize(front ? vNormal : -vNormal);
  float diffuse = max(dot(n, uLight), 0.0);
  // Soft shade into the gutter by the rings.
  float gutter = mix(0.8, 1.0, smoothstep(0.0, 0.14, vUv.x));
  col *= (0.58 + 0.5 * diffuse) * gutter;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export type PageProps = {
  /** What is printed on the side facing up while the page rests on `side`. */
  content: PageContent | null;
  /** What is printed on the reverse (seen once the page has turned over). */
  back?: PageContent | null;
  side: Side;
  /** 0 = resting on `side`, 1 = turned over to the other side. A getter is read every frame. */
  turning: number | (() => number);
  /** Draws a page's face. Placeholder now; Tasks 6–7 pass the real page art. */
  renderPage: (content: PageContent | null) => Texture;
  /** Bend while turning (0 keeps the page flat, e.g. while it rides the cover). */
  curl?: number;
  /** Crossfade content changes (reduced motion) instead of swapping. */
  fade?: boolean;
  /** Height of the spine pivot. */
  y?: number;
  /** Hidden pages stay mounted (the turning leaf between turns). */
  visible?: boolean;
};

type Uniforms = Record<string, IUniform>;

function makeUniforms(): Uniforms {
  return {
    uTurn: { value: 0 },
    uSide: { value: 1 },
    uCurl: { value: CURL },
    uLift: { value: LIFT },
    uWidth: { value: PAGE.width },
    uRight: { value: null },
    uLeft: { value: null },
    uPrevRight: { value: null },
    uPrevLeft: { value: null },
    uMix: { value: 1 },
    uLight: { value: LIGHT },
  };
}

/**
 * One leaf of paper: a segmented plane bent around the spine in the vertex
 * shader, so a page turn is just a uniform change (no per-frame allocation,
 * one draw call per page).
 */
export function Page({ content, back = null, side, turning, renderPage, curl = CURL, fade = false, y = 0, visible = true }: PageProps) {
  const mesh = useRef<Mesh<PlaneGeometry, ShaderMaterial>>(null);
  const [uniforms] = useState(makeUniforms);
  const fading = useRef(false);

  const front = renderPage(content);
  const reverse = renderPage(back);
  const rightTex = side === "right" ? front : reverse;
  const leftTex = side === "right" ? reverse : front;

  // Everything is applied here, from the latest props (useFrame always sees
  // this render's closure): textures only when they change, the turn every frame.
  useFrame((_, delta) => {
    const u = mesh.current?.material.uniforms;
    if (!u) return;
    if (u.uRight.value !== rightTex || u.uLeft.value !== leftTex) {
      if (fade && u.uRight.value !== null) {
        u.uPrevRight.value = u.uRight.value;
        u.uPrevLeft.value = u.uLeft.value;
        u.uMix.value = 0;
        fading.current = true;
      } else {
        u.uPrevRight.value = rightTex;
        u.uPrevLeft.value = leftTex;
        u.uMix.value = 1;
        fading.current = false;
      }
      u.uRight.value = rightTex;
      u.uLeft.value = leftTex;
    }
    u.uSide.value = side === "right" ? 1 : -1;
    u.uCurl.value = curl;
    u.uTurn.value = typeof turning === "number" ? turning : turning();
    if (fading.current) {
      u.uMix.value = Math.min(1, u.uMix.value + delta / FADE_S);
      if (u.uMix.value >= 1) fading.current = false;
    }
  });

  return (
    <mesh ref={mesh} position-y={y} visible={visible} frustumCulled={false}>
      <planeGeometry args={[PAGE.width, PAGE.height, SEGMENTS, 1]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        side={DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}
