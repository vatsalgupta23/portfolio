"use client";

import { useEffect } from "react";
import { statusText } from "./pageTurn";
import { TabButtons } from "./Tabs";
import { useBinder } from "./useBinder";

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

/**
 * HTML controls over the canvas: Open, previous/next, the section tabs, ←/→
 * keys, and a polite live region announcing "Experience, page 2 of 3".
 */
export function Controls() {
  const { state, spreads, dispatch } = useBinder();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || isTyping(e.target)) return;
      if (e.key === "ArrowRight") dispatch({ type: "next" });
      else if (e.key === "ArrowLeft") dispatch({ type: "prev" });
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);

  return (
    <>
      <TabButtons />
      <div className="binder-controls">
        {!state.open && (
          <button type="button" className="binder-open" aria-label="Open binder" onClick={() => dispatch({ type: "open" })}>
            Open
          </button>
        )}
        <div className="binder-arrows">
          <button type="button" aria-label="Previous page" onClick={() => dispatch({ type: "prev" })}>
            ←
          </button>
          <p data-binder-status aria-live="polite" aria-atomic="true">
            {statusText(state, spreads)}
          </p>
          <button type="button" aria-label="Next page" onClick={() => dispatch({ type: "next" })}>
            →
          </button>
        </div>
      </div>
    </>
  );
}
