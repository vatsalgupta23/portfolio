import type { CardData } from "@/data/resume";
import { TYPE_COLORS, TypeGlyph } from "./TypeIcon";

/** Procedural illustration for the card's art window: no external images needed. */
export function CardArt({ card }: { card: CardData }) {
  const c = TYPE_COLORS[card.type];
  const tokens = card.stack.slice(0, 5);
  const gid = `art-${card.id}`;
  return (
    <div className="tc-art-scene">
      <svg viewBox="0 0 160 96" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id={`${gid}-bg`} cx="50%" cy="55%" r="75%">
            <stop offset="0%" stopColor={c.light} />
            <stop offset="55%" stopColor={c.base} />
            <stop offset="100%" stopColor={c.dark} />
          </radialGradient>
          <pattern id={`${gid}-grid`} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M8 0H0V8" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth=".5" />
          </pattern>
        </defs>
        <rect width="160" height="96" fill={`url(#${gid}-bg)`} />
        <rect width="160" height="96" fill={`url(#${gid}-grid)`} />
        {[46, 34, 22].map((r, i) => (
          <circle
            key={r}
            cx="80"
            cy="50"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,.35)"
            strokeWidth={i === 2 ? 1.2 : 0.6}
            strokeDasharray={i === 0 ? "2 3" : undefined}
          />
        ))}
        {/* speed lines */}
        {Array.from({ length: 14 }).map((_, i) => {
          const a = (i / 14) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={80 + Math.cos(a) * 52}
              y1={50 + Math.sin(a) * 52}
              x2={80 + Math.cos(a) * 90}
              y2={50 + Math.sin(a) * 90}
              stroke="rgba(255,255,255,.22)"
              strokeWidth=".8"
            />
          );
        })}
      </svg>
      <div className="tc-art-hero" style={{ color: "#fff", filter: `drop-shadow(0 0.6cqw 1.2cqw ${c.dark})` }}>
        <TypeGlyph type={card.type} className="h-full w-full" />
      </div>
      {tokens.map((t, i) => (
        <span key={t} className={`tc-art-token tc-art-token-${i}`}>
          {t}
        </span>
      ))}
    </div>
  );
}
