"use client";

import { useCallback, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Camera } from "three";
import { isShown } from "../cards/CardMesh";
import { screenRectInto, type Rect } from "../cards/geometry";
import { resting } from "../pageTurn";
import { useBinder } from "../useBinder";
import { pageLinks, type PageLink } from "./links";
import { useLinkStore, type LinkStore } from "./linkStore";

/**
 * The printed links of the open pages as real links (keyboard, screen
 * readers, "open in new tab"). Each sits over its printed link (kept there by
 * <LinkSync>), draws nothing but a focus outline, and lets the pointer
 * through to the canvas, where the hotspot handles clicks.
 */
export function LinkMirrors() {
  const { state, spreads } = useBinder();
  const store = useLinkStore();
  if (!state.open || state.inspecting !== null) return null;
  const { left, right } = resting(spreads, state.mode, state.index);
  const links = [...pageLinks(left), ...pageLinks(right)];
  if (links.length === 0) return null;
  return (
    <nav aria-label="Links on this page" className="binder-links">
      {links.map((link) => (
        <LinkMirror key={link.id} link={link} store={store} />
      ))}
    </nav>
  );
}

/**
 * One mirror. Its ref callback is stable per link, so cleanup (which clears
 * the 3D focus tint) runs on unmount only, not on every render.
 */
function LinkMirror({ link, store }: { link: PageLink; store: LinkStore }) {
  const { id } = link;
  const ref = useCallback(
    (el: HTMLAnchorElement | null) => {
      if (!el) return;
      store.anchors.set(id, el);
      store.placeAnchor?.(el, id);
      return () => {
        if (store.anchors.get(id) === el) store.anchors.delete(id);
        store.clearFocused(id);
      };
    },
    [id, store],
  );
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={link.name}
      ref={ref}
      onFocus={() => store.setFocused(id)}
      onBlur={() => store.clearFocused(id)}
    >
      {link.text}
    </a>
  );
}

class AnchorSync {
  private readonly v = new Vector3();
  private readonly ndc = new Float32Array(8);
  private readonly rect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  private camera: Camera | null = null;
  private width = 0;
  private height = 0;

  constructor(private readonly store: LinkStore) {}

  run(camera: Camera, width: number, height: number) {
    this.camera = camera;
    this.width = width;
    this.height = height;
    this.store.anchors.forEach(this.place);
  }

  readonly place = (anchor: HTMLAnchorElement, id: string) => {
    const { v, ndc, rect, camera } = this;
    const mesh = this.store.meshes.get(id);
    if (!mesh || !camera || !isShown(mesh)) {
      if (anchor.style.visibility !== "hidden") anchor.style.visibility = "hidden";
      return;
    }
    const w = mesh.userData.width / 2;
    const h = mesh.userData.height / 2;
    mesh.updateWorldMatrix(true, false);
    for (let i = 0; i < 4; i++) {
      v.set(i % 2 ? w : -w, i < 2 ? -h : h, 0).applyMatrix4(mesh.matrixWorld).project(camera);
      ndc[2 * i] = v.x;
      ndc[2 * i + 1] = v.y;
    }
    screenRectInto(rect, ndc, 4, this.width, this.height);
    const transform = `translate(${rect.x.toFixed(1)}px, ${rect.y.toFixed(1)}px)`;
    if (anchor.style.transform !== transform) anchor.style.transform = transform;
    const width = `${rect.width.toFixed(1)}px`;
    const height = `${rect.height.toFixed(1)}px`;
    if (anchor.style.width !== width) anchor.style.width = width;
    if (anchor.style.height !== height) anchor.style.height = height;
    if (anchor.style.visibility !== "visible") anchor.style.visibility = "visible";
  };
}

/**
 * Inside the canvas: each frame, keeps every link mirror over its hotspot's
 * projected rect (hidden while its page is turning). Styles are written only
 * when they change.
 */
export function LinkSync() {
  const store = useLinkStore();
  const [sync] = useState(() => new AnchorSync(store));
  useEffect(() => {
    store.setPlaceAnchor(sync.place);
    return () => store.setPlaceAnchor(null);
  }, [store, sync]);
  useFrame(({ camera, size }) => sync.run(camera, size.width, size.height));
  return null;
}
