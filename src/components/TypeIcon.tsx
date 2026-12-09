import type { CardType } from "@/data/resume";

export const TYPE_COLORS: Record<CardType, { base: string; light: string; dark: string; label: string }> = {
  electric: { base: "#f6c823", light: "#fff4b8", dark: "#a07c00", label: "Electric" },
  water: { base: "#3d9cf0", light: "#d4ebff", dark: "#145a9c", label: "Water" },
  fire: { base: "#f2603c", light: "#ffd9cc", dark: "#a12a0d", label: "Fire" },
  grass: { base: "#4cb860", light: "#d6f5d9", dark: "#22702f", label: "Grass" },
  psychic: { base: "#a46cf2", light: "#ece0ff", dark: "#5b2aa6", label: "Psychic" },
  steel: { base: "#8f9bb0", light: "#e6eaf1", dark: "#4a5468", label: "Steel" },
};

const PATHS: Record<CardType, React.ReactNode> = {
  electric: <path d="M13.5 2 4.5 13.5h6l-1.5 8.5 9.5-12h-6.2L13.5 2Z" fill="currentColor" />,
  water: <path d="M12 2.5S5.5 10 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5Z" fill="currentColor" />,
  fire: (
    <path
      d="M12.5 2c.6 3.6 5.5 5.7 5.5 11a6 6 0 0 1-12 0c0-2.6 1.3-4.4 2.6-5.6.1 2.1 1.1 3.4 2.3 3.6-.5-3.4.2-6.4 1.6-9Z"
      fill="currentColor"
    />
  ),
  grass: (
    <>
      <path d="M4.5 19.5C4.5 10.5 10.5 4 20 4c0 9.5-6.5 15.5-15.5 15.5Z" fill="currentColor" />
      <path d="M5 19 14 10" stroke="rgba(255,255,255,.75)" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  psychic: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" fill="currentColor" />
      <circle cx="12" cy="12" r="3.4" fill="rgba(255,255,255,.9)" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </>
  ),
  steel: (
    <>
      <path d="M12 2.5 20.5 7.3v9.4L12 21.5l-8.5-4.8V7.3L12 2.5Z" fill="currentColor" />
      <circle cx="12" cy="12" r="3.6" fill="rgba(255,255,255,.85)" />
    </>
  ),
};

export function TypeIcon({ type, className }: { type: CardType; className?: string }) {
  const c = TYPE_COLORS[type];
  return (
    <span
      className={`tc-energy ${className ?? ""}`}
      style={{ background: `radial-gradient(circle at 35% 30%, ${c.light}, ${c.base} 55%, ${c.dark})` }}
      title={c.label}
      aria-label={`${c.label} energy`}
    >
      <svg viewBox="0 0 24 24" aria-hidden style={{ color: "#fff" }}>
        {PATHS[type]}
      </svg>
    </span>
  );
}

export function TypeGlyph({ type, className }: { type: CardType; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      {PATHS[type]}
    </svg>
  );
}
