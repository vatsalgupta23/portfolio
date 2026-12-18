import { Color, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from "three";
import type { CardData } from "@/data/resume";
import { CARD } from "./geometry";

export type FoilConfig = { area: "art" | "full"; strength: number; sparkles: boolean };

/**
 * The 2D HoloCard's rarity rules: Rare cards shine only in the art window,
 * Holo Rare over the whole card, Ultra Rare over the whole card with
 * sparkles (its gold frame is already in the face texture), Common not at all.
 */
export function foilConfig(rarity: CardData["rarity"]): FoilConfig {
  switch (rarity) {
    case "Rare":
      return { area: "art", strength: 0.6, sparkles: false };
    case "Holo Rare":
      return { area: "full", strength: 0.75, sparkles: false };
    case "Ultra Rare":
      return { area: "full", strength: 0.85, sparkles: true };
    default:
      return { area: "full", strength: 0, sparkles: false };
  }
}

/**
 * The art window (`.tc-art`, frame included) in card uv, x from the left and
 * y from the top, measured from the rendered face (cqw units, so the same at
 * any width; 300 × 419 px: x 20.4–279.6, y 77.2–220.9).
 */
export const ART_WINDOW = { x0: 0.068, x1: 0.932, y0: 0.184, y1: 0.527 } as const;

/** Direction to the scene's key light (Scene.tsx). */
export const KEY_LIGHT = new Vector3(-3.5, 7, 3).normalize();

const cardVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vUv = uv;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewW = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/*
 * Card face / back. The printed art comes from the rasterized texture (or a
 * flat type colour while it loads); the foil is layered on top:
 * - rainbow bands whose hue follows the viewing angle and the pointer, so
 *   tilting the card sweeps colour across it;
 * - a soft diagonal sheen that slides the other way;
 * - for sparkly cards, a sparse grid of glints that wink as the angle changes.
 * Nothing depends on time, so a still card is a still image (reduced motion).
 */
const cardFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uHasMap;
uniform vec3 uColor;
uniform float uStrength;
uniform float uArtOnly;
uniform vec4 uArt;
uniform float uSparkles;
uniform vec2 uPointer;
uniform float uBoost;
uniform float uOpacity;
uniform vec3 uLight;
uniform vec2 uSize;
uniform float uRadius;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewW;

float cellNoise(vec2 cell) {
  vec3 q = fract(vec3(cell.xyx) * vec3(0.1031, 0.1137, 0.0973));
  q += dot(q, q.yzx + 31.32);
  return fract((q.x + q.y) * q.z);
}

void main() {
  // Rounded corners: signed distance to the card outline, in scene units.
  vec2 p = (vUv - 0.5) * uSize;
  vec2 q = abs(p) - 0.5 * uSize + uRadius;
  if (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius > 0.0) discard;

  vec4 tex = texture2D(uMap, vUv);
  vec3 base = mix(uColor, tex.rgb, uHasMap * tex.a);
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(vViewW);
  // Same light response as the pages, so a card matches the page art it covers.
  vec3 col = base * (0.58 + 0.5 * max(dot(n, uLight), 0.0));

  if (uStrength > 0.0) {
    // y from the top, like the art window rect.
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    float inArt = step(uArt.x, uv.x) * step(uv.x, uArt.z) * step(uArt.y, uv.y) * step(uv.y, uArt.w);
    float k = uStrength * uBoost * mix(1.0, inArt, uArtOnly);

    float facing = dot(n, v);
    float sweep = facing * 1.7 + v.x * 0.9 + dot(uPointer, vec2(0.45, -0.3));
    float phase = sweep + uv.x * 0.8 + uv.y * 1.15;
    vec3 hue = 0.5 + 0.5 * cos(6.28318 * (phase + vec3(0.0, 0.34, 0.68)));
    float bands = 0.6 + 0.4 * sin(phase * 11.0);
    // Foil lifts light areas more than dark ink.
    float light = dot(base, vec3(0.299, 0.587, 0.114));
    vec3 foil = col * (0.7 + 0.6 * hue * bands) + hue * (0.06 + 0.12 * light);
    col = mix(col, foil, clamp(k, 0.0, 1.0));

    float diag = uv.x * 0.8 + uv.y;
    float at = 0.9 - sweep * 0.55;
    float sheen = exp(-pow((diag - at) / 0.12, 2.0));
    col += vec3(1.0, 0.97, 0.9) * sheen * 0.28 * k;

    if (uSparkles > 0.5) {
      vec2 grid = uv * vec2(34.0, 47.0);
      vec2 cell = floor(grid);
      float h = cellNoise(cell);
      float wink = pow(max(0.0, sin(h * 80.0 + sweep * 9.0)), 18.0);
      float dotShape = smoothstep(0.32, 0.0, length(fract(grid) - 0.5));
      col += vec3(1.0, 0.94, 0.78) * wink * dotShape * step(0.8, h) * 1.5 * k;
    }
  }
  gl_FragColor = vec4(col, uOpacity);
  #include <colorspace_fragment>
}
`;

export type CardMaterial = ShaderMaterial;

/**
 * One card side's material. Face and back share the shader (and so one GL
 * program); a back is simply a face with no foil.
 */
export function createCardMaterial({ fadeable = false }: { fadeable?: boolean } = {}): CardMaterial {
  return new ShaderMaterial({
    vertexShader: cardVertex,
    fragmentShader: cardFragment,
    uniforms: {
      uMap: { value: null },
      uHasMap: { value: 0 },
      uColor: { value: new Color("#c9c3b4") },
      uStrength: { value: 0 },
      uArtOnly: { value: 0 },
      uArt: { value: new Vector4(ART_WINDOW.x0, ART_WINDOW.y0, ART_WINDOW.x1, ART_WINDOW.y1) },
      uSparkles: { value: 0 },
      uPointer: { value: new Vector2() },
      uBoost: { value: 0.8 },
      uOpacity: { value: 1 },
      uLight: { value: KEY_LIGHT },
      uSize: { value: new Vector2(CARD.width, CARD.height) },
      uRadius: { value: CARD.radius },
    },
    transparent: fadeable,
    toneMapped: false,
  });
}

/** Sets a card side's texture (null: the placeholder colour shows). No allocation. */
export function setCardMap(m: CardMaterial, map: Texture | null) {
  if (m.uniforms.uMap.value === map) return;
  m.uniforms.uMap.value = map;
  m.uniforms.uHasMap.value = map ? 1 : 0;
}

/** Applies a card's rarity (face) and type colour (both sides) to a material. */
/** Foil intensity (hover/inspect) and the pointer it follows. No allocation. */
export function setFoilDrive(m: CardMaterial, boost: number, pointerX = 0, pointerY = 0) {
  m.uniforms.uBoost.value = boost;
  (m.uniforms.uPointer.value as Vector2).set(pointerX, pointerY);
}

export function setCardLook(m: CardMaterial, color: string, foil: FoilConfig | null) {
  (m.uniforms.uColor.value as Color).set(color);
  m.uniforms.uStrength.value = foil?.strength ?? 0;
  m.uniforms.uArtOnly.value = foil?.area === "art" ? 1 : 0;
  m.uniforms.uSparkles.value = foil?.sparkles ? 1 : 0;
}

const plainVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewW;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vUv = uv;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewW = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/*
 * Clear plastic sleeve: almost invisible except for a glossy highlight (from
 * a light placed so the highlight lands on the binder from the default
 * camera), a faint rim and the seam of the opening at the top.
 */
const sleeveFragment = /* glsl */ `
uniform vec3 uGloss;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewW;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(vViewW);
  float spec = pow(max(dot(n, normalize(uGloss + v)), 0.0), 70.0);
  float edge = max(abs(vUv.x - 0.5), abs(vUv.y - 0.5));
  float rim = smoothstep(0.475, 0.5, edge);
  float seam = smoothstep(0.012, 0.0, abs(vUv.y - 0.94));
  float a = 0.04 + 0.5 * spec + 0.16 * rim + 0.14 * seam;
  gl_FragColor = vec4(vec3(1.0), a * uOpacity);
  #include <colorspace_fragment>
}
`;

export function createSleeveMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: plainVertex,
    fragmentShader: sleeveFragment,
    uniforms: {
      uGloss: { value: new Vector3(-0.35, 0.75, -0.55).normalize() },
      uOpacity: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

/** Keyboard focus ring: a rounded band just outside the card, in the site's focus yellow. */
const ringFragment = /* glsl */ `
uniform vec2 uSize;
uniform vec2 uCard;
uniform float uRadius;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * uSize;
  vec2 q = abs(p) - 0.5 * uCard - 0.012 + uRadius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float band = 1.0 - smoothstep(0.009, 0.013, abs(d));
  float outline = 1.0 - smoothstep(0.013, 0.017, abs(d));
  if (outline <= 0.0) discard;
  vec3 col = mix(vec3(0.11, 0.1, 0.08), vec3(0.953, 0.827, 0.42), band);
  gl_FragColor = vec4(col, outline);
  #include <colorspace_fragment>
}
`;

export const RING_SIZE = { width: CARD.width + 0.07, height: CARD.height + 0.07 } as const;

export function createRingMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: plainVertex,
    fragmentShader: ringFragment,
    uniforms: {
      uSize: { value: new Vector2(RING_SIZE.width, RING_SIZE.height) },
      uCard: { value: new Vector2(CARD.width, CARD.height) },
      uRadius: { value: CARD.radius + 0.012 },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}
