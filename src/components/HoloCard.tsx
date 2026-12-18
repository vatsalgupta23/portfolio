"use client";

import { useEffect, useRef } from "react";
import { SET_TOTAL, type CardData } from "@/data/resume";
import { CardArt } from "./CardArt";
import { TYPE_COLORS, TypeIcon } from "./TypeIcon";

interface Props {
  card: CardData;
  onOpen?: (card: CardData) => void;
  className?: string;
  /** Rest tilt in degrees, used for fanned hero layout. */
  restRotate?: number;
  /**
   * Flat card for rasterizing into a 3D texture: no shine/glare/sparkle
   * layers (the 3D foil shader draws those), no pointer or focus handlers,
   * not focusable and hidden from assistive tech.
   */
  static?: boolean;
}

type Vec = { x: number; y: number; h: number };

export function HoloCard({ card, onOpen, className, restRotate = 0, static: flat = false }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const target = useRef<Vec>({ x: 0.5, y: 0.5, h: 0 });
  const current = useRef<Vec>({ x: 0.5, y: 0.5, h: 0 });
  const frame = useRef<number | null>(null);
  const kickRef = useRef<() => void>(() => {});

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const paint = () => {
      const el = ref.current;
      if (!el) return;
      const t = target.current;
      const c = current.current;
      const k = 0.14;
      c.x += (t.x - c.x) * k;
      c.y += (t.y - c.y) * k;
      c.h += (t.h - c.h) * k;

      const tilt = reduced ? 0 : 1;
    el.style.setProperty("--mx", `${c.x * 100}%`);
    el.style.setProperty("--my", `${c.y * 100}%`);
    el.style.setProperty("--rx", `${(0.5 - c.y) * 22 * tilt}deg`);
    el.style.setProperty("--ry", `${(c.x - 0.5) * 26 * tilt}deg`);
    el.style.setProperty("--bgx", `${37 + c.x * 26}%`);
    el.style.setProperty("--bgy", `${33 + c.y * 34}%`);
    el.style.setProperty("--hover", c.h.toFixed(3));
    el.style.setProperty("--dist", Math.min(1, Math.hypot(c.x - 0.5, c.y - 0.5) * 2).toFixed(3));

    const done = Math.abs(t.x - c.x) < 0.001 && Math.abs(t.y - c.y) < 0.001 && Math.abs(t.h - c.h) < 0.002;
      frame.current = done ? null : requestAnimationFrame(paint);
    };

    kickRef.current = () => {
      if (frame.current == null) frame.current = requestAnimationFrame(paint);
    };
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, []);

  const kick = () => kickRef.current();

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    target.current = {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
      h: 1,
    };
    kick();
  };
  const onLeave = () => {
    target.current = { x: 0.5, y: 0.5, h: 0 };
    kick();
  };

  const c = TYPE_COLORS[card.type];
  const fullHolo = card.rarity === "Holo Rare" || card.rarity === "Ultra Rare";
  const ultra = card.rarity === "Ultra Rare";

  const style = {
    "--type": c.base,
    "--type-light": c.light,
    "--type-dark": c.dark,
    "--rest": `${restRotate}deg`,
  } as React.CSSProperties;

  const body = (
      <div className="tc-body">
        <div className="tc-inner">
          <div className="tc-top">
            <span className="tc-stage">{card.stage}</span>
          </div>
          <div className="tc-namerow">
            <span className="tc-name">{card.name}</span>
            <span className="tc-hp">
              <small>HP</small>
              {card.hp}
            </span>
            <TypeIcon type={card.type} className="tc-energy-lg" />
          </div>

          <div className="tc-art">
            <CardArt card={card} />
            {!fullHolo && !flat && <div className="tc-shine tc-shine-art" />}
          </div>
          <div className="tc-caption">
            {card.org} · {card.location}
          </div>

          <div className="tc-moves">
            {card.moves.map((m) => (
              <div key={m.name} className="tc-move">
                <div className="tc-move-head">
                  <span className="tc-cost">
                    {m.cost.map((t, i) => (
                      <TypeIcon key={i} type={t} />
                    ))}
                  </span>
                  <span className="tc-move-name">{m.name}</span>
                  <span className="tc-dmg">{m.damage}</span>
                </div>
                <p className="tc-move-text">{m.text}</p>
              </div>
            ))}
          </div>

          <div className="tc-stats">
            <div>
              <span>weakness</span>
              <b>{card.weakness}</b>
            </div>
            <div>
              <span>resistance</span>
              <b>{card.resistance}</b>
            </div>
            <div>
              <span>retreat</span>
              <b className="tc-retreat">
                {Array.from({ length: card.retreat }).map((_, i) => (
                  <TypeIcon key={i} type="steel" />
                ))}
              </b>
            </div>
          </div>
          <p className="tc-flavor">{card.flavor}</p>
          <div className="tc-footer">
            <span>{card.dates}</span>
            <span>
              VG {card.number}/{SET_TOTAL} {ultra ? "★★" : "★"} {card.rarity}
            </span>
          </div>
        </div>
      </div>
  );

  if (flat) {
    return (
      <div aria-hidden="true" className={`tc tc-static ${ultra ? "tc-ultra" : ""} ${className ?? ""}`} style={style}>
        {body}
      </div>
    );
  }

  return (
    <button
      ref={ref}
      type="button"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onFocus={() => {
        target.current = { x: 0.62, y: 0.35, h: 0.8 };
        kick();
      }}
      onBlur={onLeave}
      onClick={() => onOpen?.(card)}
      aria-label={`${card.role} at ${card.org}, ${card.dates}. Open details.`}
      className={`tc ${ultra ? "tc-ultra" : ""} ${className ?? ""}`}
      style={style}
    >
      {body}
      {fullHolo && <div className="tc-shine" />}
      {ultra && <div className="tc-sparkle" />}
      <div className="tc-glare" />
    </button>
  );
}
