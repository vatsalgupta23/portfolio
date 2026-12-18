"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { canUse3D, probeEnv } from "./capability";
import { removeFromTabOrder } from "./tabOrder";

/**
 * Loads <BinderApp/> (three.js and the scene: one lazy chunk) only on the
 * client. next/dynamic's `ssr: false` must live in a Client Component, so
 * this small wrapper exists for the Server Component page.
 */
const BinderApp = dynamic(() => import("./BinderApp"), { ssr: false });

/** Back to the 2D site: CSS keys everything off this attribute. */
export function fallBackTo2D() {
  fellBack = true;
  delete document.documentElement.dataset.view;
}
let fellBack = false;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-view"] });
  return () => observer.disconnect();
}
const is3D = () => document.documentElement.dataset.view === "3d";
const onServer = () => false;

/**
 * If the scene hasn't drawn its first frame this long after the 3D view
 * starts (a chunk request that hangs, a canvas that never gets a size, a
 * scene that suspends forever), give up and show the 2D site.
 */
export const FIRST_FRAME_DEADLINE_MS = 12_000;

/** Turns a failed scene chunk (or any render error in the scene) into the 2D site. */
class FallbackBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("3D view failed, showing the 2D site instead.", error);
    fallBackTo2D();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function BinderMount() {
  const active = useSyncExternalStore(subscribe, is3D, onServer);
  const drewFrame = useRef(false);

  useLayoutEffect(() => {
    const root = document.documentElement;
    // Apply the same rules on mount: a client navigation to / (e.g. the 404
    // page's link) keeps the root layout, so the <head> script doesn't re-run;
    // in development, Strict Mode's remount also resets <html> attributes.
    // Skipped after a fallback, or when the <head> watchdog already gave up
    // on this page load (the visitor is reading the 2D site by now).
    if (!fellBack && !is3D() && root.dataset.binder !== "timeout" && canUse3D(probeEnv())) {
      root.dataset.view = "3d";
    }
    // Tells the <head> script's watchdog that the page's JavaScript booted.
    root.dataset.binder = "mounted";
    return () => {
      // Leaving the home page (client navigation) must not leave the 3D flag behind.
      delete root.dataset.binder;
      delete root.dataset.view;
    };
  }, []);

  // The hidden 2D layer stays readable to screen readers but must not put
  // invisible links and buttons in the tab order (restored on fallback).
  useEffect(() => {
    const classic = active ? document.querySelector("[data-classic][data-enhance]") : null;
    return classic ? removeFromTabOrder(classic) : undefined;
  }, [active]);

  // After a fallback the binder controls and text bar are gone; if focus
  // went with them, put it at the start of the 2D site's content.
  const wasActive = useRef(false);
  useEffect(() => {
    if (active) {
      wasActive.current = true;
      return;
    }
    if (!wasActive.current || !fellBack) return;
    wasActive.current = false;
    // The text bar is hidden in the 2D view too, so focus there counts as lost.
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused.isConnected && !focused.closest(".binder-bar")) return;
    document.querySelector<HTMLElement>("[data-classic] main")?.focus({ preventScroll: true });
  }, [active]);

  // The 3D view only counts once the scene has drawn a frame.
  useEffect(() => {
    if (!active || drewFrame.current) return;
    const timer = window.setTimeout(() => {
      if (!drewFrame.current) {
        console.warn("3D scene never drew a frame, showing the 2D site instead.");
        fallBackTo2D();
      }
    }, FIRST_FRAME_DEADLINE_MS);
    return () => window.clearTimeout(timer);
  }, [active]);

  const onFirstFrame = useCallback(() => {
    drewFrame.current = true;
  }, []);

  if (!active) return null;
  return (
    <FallbackBoundary>
      <BinderApp onFallback={fallBackTo2D} onFirstFrame={onFirstFrame} />
    </FallbackBoundary>
  );
}
