import { PerspectiveCamera, Vector3 } from "three";
import { PAGE } from "./Page";
import type { Mode } from "./state";

/** Desktop framing, shared with the poster (src/binder/Poster.tsx). */
export const CAMERA = { position: [0, 6.2, 5.4] as const, fov: 32, target: [0, 0, 0.15] as const };

/**
 * Phones: the page stays between the text bar (top) and the tab bar and
 * arrows (bottom), as shares of the viewport height, and fills this share
 * of the width.
 */
export const PHONE_BAND = { top: 0.085, bottom: 0.16, width: 0.94 } as const;

/**
 * Phones look down more steeply than the desktop camera: less foreshortening,
 * so the page's printed text stays readable at phone size.
 */
const PHONE_VIEW = [0, 6.2, 3.4] as const;

/** Page surface height (cover + paper block, Binder.tsx PIVOT). */
const SURFACE_Y = 0.105;

export type Framing = { position: Vector3; target: Vector3 };

const corners = [-1, 1].flatMap((sx) =>
  [-1, 1].map((sz) => new Vector3((sx * PAGE.width) / 2, SURFACE_Y, (sz * PAGE.height) / 2)),
);

/**
 * Where the camera sits and looks. Spread mode keeps the desktop framing;
 * single (phone) mode looks down more steeply (PHONE_VIEW) and moves in
 * until one page fills the width (out, on very narrow screens), and slides along the desk
 * so the page sits centred in the band between the HTML bars.
 */
export function cameraFor(mode: Mode, aspect: number): Framing {
  const position = new Vector3(...CAMERA.position);
  const target = new Vector3(...CAMERA.target);
  if (mode === "spread" || !(aspect > 0)) return { position, target };

  const dir = new Vector3(...PHONE_VIEW).normalize();
  const cam = new PerspectiveCamera(CAMERA.fov, aspect, 0.1, 60);
  const v = new Vector3();
  const top = 1 - 2 * PHONE_BAND.top;
  const bottom = -1 + 2 * PHONE_BAND.bottom;

  // Page extent in NDC with the camera `d` from a target at z = tz.
  const extent = (d: number, tz: number) => {
    target.set(0, 0, tz);
    cam.position.copy(target).addScaledVector(dir, d);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    let x = 0;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const c of corners) {
      v.copy(c).project(cam);
      x = Math.max(x, Math.abs(v.x));
      y0 = Math.min(y0, v.y);
      y1 = Math.max(y1, v.y);
    }
    return { x, y0, y1 };
  };
  // Target z that centres the page in the band (moving the target down the
  // desk, +z, raises the page on screen).
  const centred = (d: number) => {
    let lo = -3;
    let hi = 3;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const e = extent(d, mid);
      if ((e.y0 + e.y1) / 2 < (top + bottom) / 2) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const fits = (d: number) => {
    const e = extent(d, centred(d));
    return e.x <= PHONE_BAND.width && e.y1 <= top && e.y0 >= bottom;
  };

  let near = 2;
  let far = 40;
  for (let i = 0; i < 40; i++) {
    const mid = (near + far) / 2;
    if (fits(mid)) far = mid;
    else near = mid;
  }
  const tz = centred(far);
  target.set(0, 0, tz);
  position.copy(target).addScaledVector(dir, far);
  return { position, target };
}
