"use client";

import { createContext, createElement, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import type { Spread } from "./layout";
import { createReducer, initialState, type BinderAction, type BinderState } from "./state";

type BinderContextValue = { state: BinderState; dispatch: Dispatch<BinderAction>; spreads: Spread[] };

const BinderContext = createContext<BinderContextValue | null>(null);

/** Portrait phones see one page at a time. */
export const SINGLE_PAGE_QUERY = "(max-width: 767px) and (orientation: portrait)";

/**
 * Owns binder navigation for both the HTML controls and the 3D scene
 * (R3F bridges this context into the <Canvas>).
 */
export function BinderProvider({ spreads, children }: { spreads: Spread[]; children: ReactNode }) {
  const reducer = useMemo(() => createReducer(spreads), [spreads]);
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    const mq = window.matchMedia(SINGLE_PAGE_QUERY);
    const update = () => dispatch({ type: "setMode", mode: mq.matches ? "single" : "spread" });
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const value = useMemo(() => ({ state, dispatch, spreads }), [state, spreads]);
  return createElement(BinderContext.Provider, { value }, children);
}

export function useBinder(): BinderContextValue {
  const value = useContext(BinderContext);
  if (!value) throw new Error("useBinder must be used inside <BinderProvider>");
  return value;
}
