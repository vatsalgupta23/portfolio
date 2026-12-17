import { profile } from "@/data/resume";

/**
 * What a 3D-capable visitor sees before the scene's first frame: a static
 * picture of the closed binder on the desk (same colours and roughly the same
 * framing as the scene camera), plus the text bar. Only displayed under
 * html[data-view="3d"]; BinderApp sets data-hidden once the canvas has drawn,
 * and the poster fades out. Decorative, so hidden from assistive tech; the 2D
 * site carries the content for screen readers.
 */
export function Poster() {
  return (
    <>
      <div data-poster className="binder-poster" aria-hidden>
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
          <defs>
            <radialGradient id="poster-desk" cx="50%" cy="58%" r="75%">
              <stop offset="0" stopColor="#9a7452" />
              <stop offset="0.55" stopColor="#7c5a3d" />
              <stop offset="1" stopColor="#3b2a1e" />
            </radialGradient>
            <radialGradient id="poster-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#1d140d" stopOpacity="0.55" />
              <stop offset="1" stopColor="#1d140d" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="poster-cover" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#2f4a3c" />
              <stop offset="1" stopColor="#1f3329" />
            </linearGradient>
          </defs>
          <rect width="1600" height="900" fill="url(#poster-desk)" />
          <ellipse cx="812" cy="520" rx="330" ry="250" fill="url(#poster-shadow)" />
          {/* closed binder, seen from above and in front */}
          <polygon points="590,250 1010,250 1050,700 550,700" fill="url(#poster-cover)" />
          <polygon points="550,700 1050,700 1050,722 550,722" fill="#17261e" />
          <polygon points="590,250 630,250 594,700 550,700" fill="#253b30" />
          <text
            x="820"
            y="455"
            textAnchor="middle"
            fill="#e9dcc2"
            fontSize="56"
            fontWeight="600"
            style={{ fontFamily: "var(--font-serif), serif" }}
          >
            {profile.name}
          </text>
          <text
            x="820"
            y="505"
            textAnchor="middle"
            fill="#c8b897"
            fontSize="22"
            letterSpacing="3"
            style={{ fontFamily: "var(--font-mono-face), monospace" }}
          >
            COMPUTER SCIENCE · MICHIGAN STATE
          </text>
        </svg>
      </div>

      {/* Always-available plain HTML links over the canvas. */}
      <nav aria-label="Site" className="binder-bar">
        <span className="font-serif font-semibold">{profile.name}</span>
        <a href={`mailto:${profile.email}`}>Email</a>
        <a href={profile.github} target="_blank" rel="noreferrer">
          GitHub
        </a>
        <a href={profile.linkedin} target="_blank" rel="noreferrer">
          LinkedIn
        </a>
        <a href="/text">Text version</a>
      </nav>
    </>
  );
}
