import { describe, expect, test } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { PAGE } from "./Page";
import { cameraFor, CAMERA, PHONE_BAND } from "./camera";

function project(aspect: number, mode: "spread" | "single") {
  const { position, target } = cameraFor(mode, aspect);
  const cam = new PerspectiveCamera(CAMERA.fov, aspect, 0.1, 60);
  cam.position.copy(position);
  cam.lookAt(target);
  cam.updateMatrixWorld();
  // Single mode centres the right-hand page on the spine axis (Binder shifts it by -width/2).
  const corners = [-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) => new Vector3((sx * PAGE.width) / 2, 0.1, (sz * PAGE.height) / 2).project(cam)),
  );
  return corners;
}

describe("cameraFor", () => {
  test("spread mode keeps the desktop framing", () => {
    const { position } = cameraFor("spread", 16 / 9);
    expect(position.toArray()).toEqual([...CAMERA.position]);
  });

  for (const [w, h] of [
    [375, 812],
    [390, 844],
    [430, 932],
    [360, 640],
  ]) {
    test(`a ${w}×${h} phone fits one page across the width, clear of the bars`, () => {
      const ndc = project(w / h, "single");
      const xs = ndc.map((v) => v.x);
      const ys = ndc.map((v) => v.y);
      // Fills most of the width without clipping.
      expect(Math.max(...xs)).toBeLessThanOrEqual(0.97);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(-0.97);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1.7);
      // Between the text bar (top) and the tab bar + arrows (bottom).
      expect(Math.max(...ys)).toBeLessThanOrEqual(1 - 2 * PHONE_BAND.top + 1e-3);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(-1 + 2 * PHONE_BAND.bottom - 1e-3);
    });
  }

  test("phones look down steeply enough that the far edge isn't much narrower than the near one", () => {
    const ndc = project(375 / 812, "single");
    // corners: (-x,-z) (-x,+z) (+x,-z) (+x,+z); -z is the far (top) edge.
    const far = ndc[2].x - ndc[0].x;
    const near = ndc[3].x - ndc[1].x;
    expect(far / near).toBeGreaterThan(0.8);
  });
});
