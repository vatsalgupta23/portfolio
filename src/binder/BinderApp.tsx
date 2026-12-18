"use client";

import { useCallback, useMemo } from "react";
import { experience, projects } from "@/data/resume";
import { CardStoreProvider } from "./cards/cardsContext";
import { buildSpreads } from "./layout";
import { Controls } from "./Controls";
import Scene from "./Scene";
import { LinkStoreProvider } from "./pages/linkStore";
import { BinderProvider } from "./useBinder";

/**
 * The 3D view. Loaded lazily (see BinderMount) so three.js never ships with
 * the 2D site. Any failure (context creation, context loss, a render error)
 * calls onFallback, which removes html[data-view] and brings the 2D site back.
 */
export default function BinderApp({
  onFallback,
  onFirstFrame: notifyFirstFrame,
}: {
  onFallback: () => void;
  /** Called once the scene has drawn (BinderMount's first-frame deadline). */
  onFirstFrame: () => void;
}) {
  const spreads = useMemo(() => buildSpreads(experience, projects), []);

  const onFirstFrame = useCallback(() => {
    // The scene has drawn: fade the static poster out (CSS transition).
    document.querySelector<HTMLElement>("[data-poster]")?.setAttribute("data-hidden", "true");
    notifyFirstFrame();
  }, [notifyFirstFrame]);

  return (
    <BinderProvider spreads={spreads}>
      <CardStoreProvider>
        <LinkStoreProvider>
          <div className="binder-stage">
            <Scene onFirstFrame={onFirstFrame} onContextLost={onFallback} onTooSlow={onFallback} />
          </div>
          {/* Outside the stage so they stack above the poster as well. */}
          <Controls />
        </LinkStoreProvider>
      </CardStoreProvider>
    </BinderProvider>
  );
}
