import { CardCollection } from "@/components/CardCollection";
import { activities, experience, profile, projects, skills } from "@/data/resume";

const NAV = [
  { href: "#experience", label: "Experience" },
  { href: "#projects", label: "Projects" },
  { href: "#skills", label: "Skills" },
  { href: "#contact", label: "Contact" },
];

function Section({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-16 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-10 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t-2 border-foreground pt-3">
          <h2 className="font-serif text-3xl font-semibold sm:text-4xl">{title}</h2>
          {note && <p className="text-sm text-muted">{note}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

/**
 * The readable 2D site: every section as semantic HTML. It is always in the
 * server HTML. On the home page (`enhance`) CSS hides it visually, but not
 * from screen readers, while the 3D binder is active (`html[data-view="3d"]`);
 * on /text it is simply the page.
 */
export function ClassicSite({ enhance = false }: { enhance?: boolean }) {
  const heroCards = [experience[1], experience[0], experience[2]];

  return (
    <div data-classic data-enhance={enhance || undefined} className="flex-1 overflow-x-clip">
      <header className="border-b border-line">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 sm:px-6">
          <a href="#top" className="font-serif text-lg font-semibold">
            Vatsal Gupta
          </a>
          <div className="flex gap-5 text-sm">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="text-muted transition-colors hover:text-foreground">
                {n.label}
              </a>
            ))}
          </div>
        </nav>
      </header>

      {/* tabIndex -1: focus lands here when the 3D view falls back (BinderMount). */}
      <main id="top" tabIndex={-1} className="outline-none">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-14 pb-10 sm:px-6 md:pt-20 lg:grid-cols-[1fr_440px] lg:gap-16">
          <div className="max-w-xl">
            <h1 className="font-serif text-5xl leading-[1.02] font-semibold tracking-tight sm:text-6xl">
              Vatsal Gupta
            </h1>
            <p className="mt-6 text-lg leading-relaxed">
              I study computer science at Michigan State University. This year I interned at Delta Dental of
              Michigan, working on an Angular and Java/Quarkus platform that pulls structured data out of uploaded
              documents.
            </p>
            <p className="mt-4 leading-relaxed text-muted">
              I also lead development of the MSU Museum&apos;s accessibility app. It recognizes exhibits over NFC and
              RFID and plays audio for visitors with visual impairments, and you can download it from the App Store
              and Google Play.
            </p>
            <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 font-mono text-sm">
              <a className="ink-link" href={`mailto:${profile.email}`}>
                {profile.email}
              </a>
              <a className="ink-link" href={profile.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a className="ink-link" href={profile.linkedin} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
            </p>
          </div>
          <figure>
            <CardCollection cards={heroCards} layout="fan" />
            <figcaption className="mt-1 text-center text-sm text-muted">
              Hover to tilt a card, click it to read the details.
            </figcaption>
          </figure>
        </section>

        <Section id="experience" title="Experience" note="Each job is a card. Click one for the full description.">
          <CardCollection cards={experience} />
        </Section>

        <Section id="projects" title="Projects">
          <div className="space-y-20">
            {projects.map((p) => (
              <article key={p.id} className="grid items-start gap-10 lg:grid-cols-[300px_1fr] lg:gap-14">
                <CardCollection cards={[p]} layout="single" />
                <div className="max-w-2xl">
                  <p className="font-mono text-xs text-muted">{p.dates}</p>
                  <h3 className="mt-1 font-serif text-2xl font-semibold sm:text-3xl">{p.org}</h3>
                  <p className="mt-1 text-muted">{p.role}</p>
                  <ul className="mt-5 list-disc space-y-2.5 pl-5 leading-relaxed marker:text-muted">
                    {p.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                  <p className="mt-5 font-mono text-xs leading-relaxed text-muted">{p.stack.join(", ")}</p>
                  {p.links && (
                    <p className="mt-5 flex gap-6 font-mono text-sm">
                      {p.links.repo && (
                        <a className="ink-link" href={p.links.repo} target="_blank" rel="noreferrer">
                          Code on GitHub
                        </a>
                      )}
                      {p.links.live && (
                        <a className="ink-link" href={p.links.live} target="_blank" rel="noreferrer">
                          Live site
                        </a>
                      )}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </Section>

        <Section id="skills" title="Skills and education">
          <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
            <dl className="divide-y divide-line border-y border-line">
              {skills.map((group) => (
                <div key={group.label} className="grid gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-6">
                  <dt className="font-mono text-sm text-muted">{group.label}</dt>
                  <dd>{group.items.join(", ")}</dd>
                </div>
              ))}
            </dl>
            <div>
              <h3 className="font-serif text-xl font-semibold">{profile.education.school}</h3>
              <p className="mt-1 text-muted">
                {profile.education.degree}, {profile.education.college}
              </p>
              <ul className="mt-5 space-y-3">
                {activities.map((a) => (
                  <li key={a.title}>
                    {a.title}, {a.org}
                    {a.dates && <span className="block font-mono text-xs text-muted">{a.dates}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <Section id="contact" title="Contact">
          <p className="max-w-xl text-lg leading-relaxed">
            I&apos;m looking for full-stack and mobile engineering roles. Email is the best way to reach me:{" "}
            <a className="ink-link" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
            . You can also find me on{" "}
            <a className="ink-link" href={profile.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>{" "}
            and{" "}
            <a className="ink-link" href={profile.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            .
          </p>
        </Section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted sm:px-6">© 2026 {profile.name}</footer>
    </div>
  );
}
