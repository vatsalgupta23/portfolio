"use client";

import { useEffect, useRef } from "react";
import { cardById } from "./cards/CardMesh";
import { FocusLayer } from "./cards/FocusLayer";
import { CardDetails, InspectorControls } from "./cards/Inspector";
import { pagesInOrder } from "./layout";
import { statusText } from "./pageTurn";
import { LinkMirrors } from "./pages/LinkMirrors";
import { TabButtons } from "./Tabs";
import { useBinder } from "./useBinder";

const roleOf = (id: string) => cardById.get(id)?.role;

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

/**
 * HTML controls over the canvas: Open, previous/next, the section tabs, the
 * cards' focus buttons, ←/→ keys (previous/next card while one is out, Esc
 * puts it back), the inspected card's controls, and a polite live region
 * announcing "Experience, page 2 of 3" or the inspected card.
 */
export function Controls() {
  const { state, spreads, dispatch } = useBinder();
  const nextButton = useRef<HTMLButtonElement>(null);
  const prevButton = useRef<HTMLButtonElement>(null);
  /** Set when the Open button (about to unmount) had focus: Next gets it once open commits. */
  const focusNextOnOpen = useRef(false);
  const last = (state.mode === "spread" ? spreads.length : pagesInOrder(spreads).length) - 1;
  // aria-disabled (not disabled) keeps the arrows focusable, so reaching an
  // end with the keyboard never drops focus to <body>.
  const inspecting = state.inspecting !== null;
  const noPrev = !state.open || inspecting || state.index <= 0;
  const noNext = !state.open || inspecting || state.index >= last;

  // Focus moves to Next only after "open" has committed, so it's announced
  // as available (its aria-disabled has already cleared).
  useEffect(() => {
    if (!state.open || !focusNextOnOpen.current) return;
    focusNextOnOpen.current = false;
    nextButton.current?.focus();
  }, [state.open]);

  useEffect(() => {
    /**
     * A page turn unmounts the card buttons and link mirrors of the pages
     * it leaves. If one of them has focus, hand focus to the arrow that
     * matches the key first, so it never falls to <body>. (The arrow always
     * exists; the new pages' buttons only appear once their cards land, and
     * text pages have none.)
     */
    const keepFocus = (dir: 1 | -1) => {
      const active = document.activeElement;
      // Only → opens the binder (← on the closed binder does nothing).
      if (active?.closest(".binder-open")) focusNextOnOpen.current = dir === 1;
      else if (active?.closest(".binder-cards, .binder-links")) {
        (dir === 1 ? nextButton : prevButton).current?.focus({ preventScroll: true });
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || isTyping(e.target)) return;
      if (e.key === "ArrowRight") {
        if (!inspecting) keepFocus(1);
        dispatch(inspecting ? { type: "inspectNeighbor", dir: 1 } : { type: "next" });
      } else if (e.key === "ArrowLeft") {
        if (!inspecting) keepFocus(-1);
        dispatch(inspecting ? { type: "inspectNeighbor", dir: -1 } : { type: "prev" });
      } else if (e.key === "Escape" && inspecting) dispatch({ type: "release" });
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, inspecting]);

  return (
    <>
      <TabButtons />
      <FocusLayer />
      <LinkMirrors />
      <div className="binder-controls">
        {inspecting && <InspectorControls />}
        {!state.open && (
          <button
            type="button"
            className="binder-open"
            aria-label="Open binder"
            onClick={() => {
              // This button unmounts once open: focus goes to Next after the commit.
              focusNextOnOpen.current = true;
              dispatch({ type: "open" });
            }}
          >
            Open
          </button>
        )}
        <div className="binder-arrows">
          <button
            ref={prevButton}
            type="button"
            aria-label="Previous page"
            aria-disabled={noPrev}
            onClick={() => !noPrev && dispatch({ type: "prev" })}
          >
            ←
          </button>
          <p data-binder-status aria-live="polite" aria-atomic="true">
            {statusText(state, spreads, roleOf)}
          </p>
          <button
            ref={nextButton}
            type="button"
            aria-label="Next page"
            aria-disabled={noNext}
            onClick={() => !noNext && dispatch({ type: "next" })}
          >
            →
          </button>
        </div>
      </div>
      {/* After the controls in reading order, but outside .binder-controls: its transform would become the panel's containing block. */}
      <CardDetails />
    </>
  );
}
