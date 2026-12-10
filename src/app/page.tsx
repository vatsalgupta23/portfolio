import { CardCollection } from "@/components/CardCollection";
import { TYPE_COLORS, TypeIcon } from "@/components/TypeIcon";
import { activities, experience, profile, projects, skills, type CardType } from "@/data/resume";

const NAV = [
  { href: "#experience", label: "Experience" },
  { href: "#projects", label: "Projects" },
  { href: "#skills", label: "Skills" },
  { href: "#contact", label: "Contact" },
];

const SKILL_TYPES: CardType[] = ["electric", "psychic", "water", "steel", "grass"];

function SectionHeading({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <div className="mb-12 max-w-2xl">
      <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">{kicker}</p>
      <h2 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">{title}</h2>
      {sub && <p className="mt-4 text-lg text-muted">{sub}</p>}
    </div>
  );
}

function IconLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel="noreferrer"
      aria-label={label}
      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-4 py-2.5 text-sm font-medium text-foreground/90 transition hover:border-white/25 hover:bg-surface-2"
    >
      {children}
      <span>{label}</span>
    </a>
  );
}

const GithubIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
    <path d="M12 .5A11.5 11.5 0 0 0 8.4 22.9c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5Z" />
  </svg>
);
const LinkedinIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
    <path d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2ZM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2Zm1.8 13.1H3.5V9h3.6v11.5ZM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0Z" />
  </svg>
);
const MailIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

export default function Home() {
  const heroCards = [experience[1], experience[0], experience[2]];

  return (
    <div className="relative flex-1 overflow-x-clip">
      <div className="bg-stage pointer-events-none absolute inset-0 -z-10" />
      <div className="bg-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[900px]" />

      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-line bg-background/70 backdrop-blur-lg">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <a href="#top" className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight">
            <TypeIcon type="electric" className="!h-7 !w-7" />
            <span>vatsal.dev</span>
          </a>
          <div className="hidden gap-1 sm:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="rounded-full px-4 py-2 text-sm text-muted transition hover:bg-surface-2 hover:text-foreground">
                {n.label}
              </a>
            ))}
          </div>
          <a
            href={`mailto:${profile.email}`}
            className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black transition hover:brightness-110"
          >
            Say hi
          </a>
        </nav>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-16 pb-24 sm:px-6 md:pt-24 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-1 font-mono text-xs text-muted">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Open to new-grad SWE roles
            </p>
            <h1 className="mt-6 font-display text-5xl leading-[0.95] font-extrabold tracking-tight sm:text-7xl">
              Hi, I&apos;m Vatsal.
              <span className="block bg-gradient-to-r from-accent via-[#ff8a5c] to-accent-2 bg-clip-text text-transparent">
                I build things that ship.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{profile.tagline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#experience"
                className="rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition hover:bg-white"
              >
                Open the card binder →
              </a>
              <IconLink href={profile.github} label="GitHub">
                <GithubIcon />
              </IconLink>
              <IconLink href={profile.linkedin} label="LinkedIn">
                <LinkedinIcon />
              </IconLink>
            </div>
            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6">
              {[
                ["4", "Roles & research"],
                ["1", "App live on iOS + Android"],
                ["7", "Languages"],
              ].map(([n, l]) => (
                <div key={l}>
                  <dt className="font-display text-3xl font-bold">{n}</dt>
                  <dd className="mt-1 text-xs text-muted">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative">
            <CardCollection cards={heroCards} layout="fan" />
            <p className="mt-2 text-center font-mono text-xs text-muted">hover to tilt · click to inspect</p>
          </div>
        </section>

        {/* Experience */}
        <section id="experience" className="scroll-mt-20 border-t border-line bg-surface/30 py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              kicker="Experience · Set 01"
              title="The collection"
              sub="Every role is a card. Hover to catch the holo foil, and click any card for the full story."
            />
            <CardCollection cards={experience} />
          </div>
        </section>

        {/* Projects */}
        <section id="projects" className="scroll-mt-20 py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading kicker="Projects · Promo" title="Built for fun (and scale)" />
            <div className="space-y-24">
            {projects.map((p) => (
              <div key={p.id} className="grid items-center gap-12 lg:grid-cols-[320px_1fr]">
                <CardCollection cards={[p]} layout="single" />
                <div>
                  <p className="font-mono text-xs tracking-widest uppercase" style={{ color: TYPE_COLORS[p.type].base }}>
                    {p.dates}
                  </p>
                  <h3 className="mt-2 font-display text-3xl font-bold">{p.org}</h3>
                  <p className="mt-1 text-muted">{p.role}</p>
                  <ul className="mt-6 space-y-3 text-[15px] leading-relaxed text-foreground/85">
                    {p.bullets.map((b) => (
                      <li key={b} className="flex gap-3">
                        <span className="mt-2 h-1.5 w-1.5 flex-none rounded-full" style={{ background: TYPE_COLORS[p.type].base }} />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-wrap gap-2">
                    {p.stack.map((s) => (
                      <span key={s} className="rounded-full border border-line bg-surface-2 px-3 py-1 font-mono text-xs text-muted">
                        {s}
                      </span>
                    ))}
                  </div>
                  {p.links && (
                    <div className="mt-6 flex flex-wrap gap-3">
                      {p.links.repo && (
                        <IconLink href={p.links.repo} label="Code">
                          <GithubIcon />
                        </IconLink>
                      )}
                      {p.links.live && (
                        <a
                          href={p.links.live}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full bg-foreground px-4 py-2.5 text-sm font-semibold text-background transition hover:bg-white"
                        >
                          Live demo ↗
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
            </div>
          </div>
        </section>

        {/* Skills */}
        <section id="skills" className="scroll-mt-20 border-t border-line bg-surface/30 py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading kicker="Energy types" title="What I work with" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {skills.map((group, i) => {
                const t = SKILL_TYPES[i % SKILL_TYPES.length];
                const c = TYPE_COLORS[t];
                return (
                  <div
                    key={group.label}
                    className="rounded-2xl border border-line bg-surface p-6 transition hover:-translate-y-1"
                    style={{ boxShadow: `inset 0 1px 0 ${c.base}33` }}
                  >
                    <div className="flex items-center gap-3">
                      <TypeIcon type={t} className="!h-8 !w-8" />
                      <h3 className="font-display text-xl font-bold">{group.label}</h3>
                    </div>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {group.items.map((s) => (
                        <span
                          key={s}
                          className="rounded-lg px-2.5 py-1 text-sm"
                          style={{ background: `${c.base}1f`, color: c.light, border: `1px solid ${c.base}40` }}
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="rounded-2xl border border-line bg-gradient-to-br from-surface to-surface-2 p-6">
                <p className="font-mono text-xs tracking-widest text-accent uppercase">Education</p>
                <h3 className="mt-3 font-display text-xl font-bold">{profile.education.school}</h3>
                <p className="mt-1 text-sm text-muted">{profile.education.college}</p>
                <p className="mt-3 text-foreground/90">{profile.education.degree}</p>
                <ul className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  {activities.map((a) => (
                    <li key={a.title}>
                      <span className="font-semibold">{a.title}</span>
                      <span className="text-muted"> · {a.org}</span>
                      {a.dates && <span className="block font-mono text-xs text-muted">{a.dates}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-20 py-28">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">Trade offer</p>
            <h2 className="mt-4 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
              Let&apos;s build something worth collecting.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
              I&apos;m looking for full-stack and mobile engineering roles. My inbox is always open.
            </p>
            <a
              href={`mailto:${profile.email}`}
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-semibold text-black transition hover:brightness-110"
            >
              <MailIcon />
              {profile.email}
            </a>
            <div className="mt-6 flex justify-center gap-3">
              <IconLink href={profile.github} label="GitHub">
                <GithubIcon />
              </IconLink>
              <IconLink href={profile.linkedin} label="LinkedIn">
                <LinkedinIcon />
              </IconLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8 text-center font-mono text-xs text-muted">
        © 2026 {profile.name} · Built with Next.js & Tailwind
      </footer>
    </div>
  );
}
