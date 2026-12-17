"use client";

import dynamic from "next/dynamic";
import { Component, useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { canUse3D, probeEnv } from "./capability";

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

  useLayoutEffect(() => {
    const root = document.documentElement;
    // In development, React's Strict Mode remount resets <html> attributes the
    // <head> script set; re-apply them. Production never takes this branch.
    if (process.env.NODE_ENV !== "production" && !fellBack && !is3D() && canUse3D(probeEnv())) {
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

  if (!active) return null;
  return (
    <FallbackBoundary>
      <BinderApp onFallback={fallBackTo2D} />
    </FallbackBoundary>
  );
}
