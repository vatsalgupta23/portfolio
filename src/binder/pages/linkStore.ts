"use client";

import { createContext, createElement, useContext, useState, type ReactNode } from "react";
import type { Mesh } from "three";

/**
 * Shared between the 3D link hotspots and their HTML mirrors; read and
 * written from frame loops and handlers (changing it re-renders nothing).
 */
export class LinkStore {
  /** Hotspot meshes on the pages lying open, by link id. */
  readonly meshes = new Map<string, Mesh>();
  /** HTML mirrors of those links, by link id. */
  readonly anchors = new Map<string, HTMLAnchorElement>();
  /** Link under the pointer. */
  hovered: string | null = null;
  /** Link whose mirror has keyboard focus. */
  focused: string | null = null;
  /** Moves a mirror over its hotspot right away (set by LinkSync in the canvas). */
  placeAnchor: ((anchor: HTMLAnchorElement, id: string) => void) | null = null;

  setPlaceAnchor(fn: ((anchor: HTMLAnchorElement, id: string) => void) | null) {
    this.placeAnchor = fn;
  }
  setHovered(id: string) {
    this.hovered = id;
  }
  clearHovered(id: string) {
    if (this.hovered === id) this.hovered = null;
  }
  setFocused(id: string) {
    this.focused = id;
  }
  clearFocused(id: string) {
    if (this.focused === id) this.focused = null;
  }
}

const LinkStoreContext = createContext<LinkStore | null>(null);

/** Wraps both the canvas and the HTML controls (R3F bridges it into the scene). */
export function LinkStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new LinkStore());
  return createElement(LinkStoreContext.Provider, { value: store }, children);
}

export function useLinkStore(): LinkStore {
  const store = useContext(LinkStoreContext);
  if (!store) throw new Error("useLinkStore must be used inside <LinkStoreProvider>");
  return store;
}

/**
 * Opens a printed link: web links in a new tab with no way back to this page
 * (noopener, noreferrer); mailto hands over to the mail app (there's no page
 * to open a tab for).
 */
export function openLink(href: string) {
  if (href.startsWith("mailto:")) window.location.href = href;
  else window.open(href, "_blank", "noopener,noreferrer");
}
