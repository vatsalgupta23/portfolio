export type CardType = "electric" | "water" | "fire" | "grass" | "psychic" | "steel";

export interface Move {
  name: string;
  cost: CardType[];
  damage: string;
  text: string;
}

export interface CardData {
  id: string;
  number: string;
  type: CardType;
  stage: string;
  name: string;
  org: string;
  role: string;
  hp: number;
  location: string;
  dates: string;
  rarity: "Common" | "Rare" | "Holo Rare" | "Ultra Rare";
  moves: Move[];
  weakness: string;
  resistance: string;
  retreat: number;
  flavor: string;
  stack: string[];
  bullets: string[];
  /** Optional buttons shown under a project: GitHub repo and live demo. */
  links?: { repo?: string; live?: string };
}

export const profile = {
  name: "Vatsal Gupta",
  title: "Full-Stack & Mobile Developer",
  tagline: "Computer science graduate of Michigan State University.",
  email: "guptavat@msu.edu",
  linkedin: "https://www.linkedin.com/in/vatsalgupta23",
  github: "https://github.com/vatsalgupta23",
  education: {
    school: "Michigan State University",
    college: "College of Engineering · East Lansing, MI",
    degree: "B.S. Computer Science",
    honors: "Dean's List Award",
  },
};

/** The two intro paragraphs (the 2D site's hero and the binder's About page). */
export const intro = [
  "I graduated from Michigan State University in August 2026 with a degree in computer science. That summer I interned at Delta Dental of Michigan, working on an Angular and Java/Quarkus platform that pulls structured data out of uploaded documents.",
  "I also led development of the MSU Museum's accessibility app. It recognizes exhibits over NFC and RFID and plays audio for visitors with visual impairments, and you can download it from the App Store and Google Play.",
] as const;

export const skills: { label: string; items: string[] }[] = [
  { label: "Languages", items: ["Python", "Java", "TypeScript", "JavaScript", "C++", "SQL", "Dart"] },
  {
    label: "AI",
    items: ["RAG", "Hybrid search", "Embeddings", "Reranking", "LLM evaluation", "Multi-agent orchestration", "Tool calling", "Claude agents"],
  },
  {
    label: "Frameworks",
    items: ["Angular", "React", "Next.js", "React Native", "Flutter", "FastAPI", "Quarkus", "Node.js", "Express", "Django", "RxJS"],
  },
  { label: "Data & Cloud", items: ["PostgreSQL", "MySQL", "Redis", "Firebase", "Azure", "Vercel"] },
  { label: "Tools", items: ["Git", "GitHub Actions", "Docker", "Playwright", "Postman", "Maven", "REST APIs", "WebSockets"] },
  { label: "Geospatial", items: ["Pandas", "NumPy", "MATLAB", "Google Earth Engine", "ArcGIS Pro"] },
];

export const experience: CardData[] = [
  {
    id: "delta-dental",
    number: "001",
    type: "electric",
    stage: "Intern · Full-Stack",
    name: "AI Full-Stack",
    org: "Delta Dental of Michigan",
    role: "Knowledge Science Intern (Full-Stack Developer)",
    hp: 130,
    location: "Okemos, MI",
    dates: "May 2026 – Aug 2026",
    rarity: "Holo Rare",
    moves: [
      {
        name: "Document Parse",
        cost: ["electric", "psychic"],
        damage: "90",
        text: "AI pipeline extracts structured data from uploads and auto-fills application fields.",
      },
      {
        name: "Gateway Relay",
        cost: ["steel", "electric", "electric"],
        damage: "120",
        text: "Java/Quarkus gateway orchestrates calls to a Python/FastAPI intelligence service.",
      },
    ],
    weakness: "Flaky PDFs",
    resistance: "Async chaos −30",
    retreat: 1,
    flavor: "Turns a pile of enterprise paperwork into clean JSON before your coffee cools.",
    stack: ["TypeScript", "Angular", "RxJS", "Java", "Quarkus", "Python", "FastAPI", "Azure", "Postman"],
    bullets: [
      "Developed an enterprise AI-powered document parsing platform: a TypeScript/Angular frontend, Java/Quarkus API gateway, and Python intelligence service that automatically extracts structured data and populates application fields.",
      "Built custom RxJS pipelines, reusable containers and UI components to manage document uploads, asynchronous processing states and API responses, and to dynamically populate extracted data.",
      "Developed backend services in Java/Quarkus (DTOs, HTTP clients, REST endpoints, utility services) to orchestrate communication between application services; validated REST APIs with Postman.",
      "Connected the Java gateway to a Python/FastAPI intelligence service that uses AI models and Azure document parsing to turn enterprise documents into structured responses.",
    ],
  },
  {
    id: "burgess",
    number: "002",
    type: "water",
    stage: "Intern · Mobile",
    name: "App Developer",
    org: "Burgess Institute, MSU",
    role: "App Developer Intern",
    hp: 110,
    location: "East Lansing, MI",
    dates: "Oct 2025 – Aug 2026",
    rarity: "Rare",
    moves: [
      {
        name: "Component Cascade",
        cost: ["water", "water"],
        damage: "70",
        text: "Reusable React and React Native components on top of REST APIs.",
      },
      {
        name: "Full-Stack Flow",
        cost: ["water", "steel", "electric"],
        damage: "100",
        text: "Node/Express and MySQL services, debugged from client to database.",
      },
    ],
    weakness: "Expo cache",
    resistance: "Tight deadlines −20",
    retreat: 1,
    flavor: "Writes the screen, the endpoint and the SQL query behind it.",
    stack: ["React", "React Native", "Expo", "TypeScript", "Node.js", "Express", "MySQL"],
    bullets: [
      "Built responsive React and React Native apps on a Node.js, Express and MySQL backend, with a library of reusable components.",
      "Designed REST APIs and the database services behind them, and debugged requests between client and server.",
      "Used Expo and React Navigation for the mobile apps and worked with startup teams to turn their product requirements into working features.",
    ],
  },
  {
    id: "museum",
    number: "003",
    type: "fire",
    stage: "Tech Lead · PM",
    name: "Museum Guide",
    org: "MSU Museum Accessibility App",
    role: "Tech Lead / Project Manager",
    hp: 160,
    location: "MSU Museum",
    dates: "Jan 2025 – Aug 2026",
    rarity: "Ultra Rare",
    moves: [
      {
        name: "Exhibit Sense",
        cost: ["fire", "electric"],
        damage: "110",
        text: "NFC/RFID detects the exhibit and plays real-time audio for visually impaired visitors.",
      },
      {
        name: "Launch Day",
        cost: ["fire", "fire", "steel"],
        damage: "200",
        text: "Leads devs, curators and vendors to ship on the App Store and Google Play.",
      },
    ],
    weakness: "Museum Wi-Fi",
    resistance: "Bluetooth drops −40",
    retreat: 2,
    flavor: "Walk up to an exhibit and the phone starts telling you about it.",
    stack: ["Flutter", "Dart", "Node.js", "WebSockets", "NFC", "RFID", "iOS", "Android"],
    bullets: [
      "Led end-to-end development and deployment of a cross-platform Flutter accessibility app with NFC/RFID exhibit detection and real-time audio for museum visitors with visual impairments; launched on the Apple App Store and Google Play.",
      "Architected a Node.js backend with REST APIs and WebSockets, enabling real-time communication between RFID infrastructure, backend services and mobile clients.",
      "Implemented native iOS and Android capabilities including NFC, Bluetooth, runtime permissions, audio-session management and multilingual media playback.",
      "Coordinated developers, museum stakeholders, accessibility specialists and external vendors through GitHub Projects, code reviews, testing and iterative releases.",
    ],
  },
  {
    id: "usda",
    number: "004",
    type: "grass",
    stage: "Researcher",
    name: "Satellite Analyst",
    org: "USDA Research, MSU",
    role: "Student Researcher",
    hp: 90,
    location: "Michigan & Sundarbans",
    dates: "Jun 2025 – Jul 2025",
    rarity: "Rare",
    moves: [
      {
        name: "Orbital Scan",
        cost: ["grass", "water"],
        damage: "60",
        text: "Reads Sentinel-1 SAR, Sentinel-2 and Landsat-8/9 imagery via Earth Engine.",
      },
      {
        name: "Mangrove Watch",
        cost: ["grass", "grass", "psychic"],
        damage: "90",
        text: "Tracks deforestation and floods 2020–2025 with NDVI and MNDWI indices.",
      },
    ],
    weakness: "Cloud cover",
    resistance: "Big rasters −20",
    retreat: 1,
    flavor: "Reads the Sundarbans one satellite pixel at a time.",
    stack: ["Google Earth Engine", "ArcGIS Pro", "MATLAB", "Python", "NumPy", "Matplotlib"],
    bullets: [
      "Analyzed environmental changes across Michigan and the Sundarbans (India) using Sentinel-1 SAR, Sentinel-2 and Landsat-8/9 data with Google Earth Engine, NASA AppEEARS and ArcGIS Pro.",
      "Processed and visualized temporal trends in mangrove deforestation and flood patterns (2020–2025) in MATLAB, computing MNDWI and NDVI to assess water presence and vegetation health.",
      "Integrated SAR-derived flood mapping with geospatial overlays and statistical analysis in Python, NumPy and Matplotlib, and wrote a technical report on climate-related changes in water patterns.",
    ],
  },
];

/**
 * Projects, newest first. To add one, copy an entry and change every field:
 * - id: kebab-case, unique.  number: leave as-is; renumberCards() below sets it.
 * - type: electric (AI/backend), water (mobile/web UI), fire (leadership/shipped
 *   product), grass (data/science), psychic (architecture/frameworks), steel (infra/tooling).
 * - rarity: "Rare" (art-only foil), "Holo Rare" (full foil), "Ultra Rare" (gold, sparkles).
 * - moves: exactly 2; damage grows with the move; text under ~90 chars so it fits the card.
 * - name: under ~14 characters or it gets cut off on the card.
 * - stack: first 4 items appear as tags in the card art.
 * - links: repo and/or live URLs.
 */
export const projects: CardData[] = [
  {
    id: "document-assistant",
    number: "008",
    type: "electric",
    stage: "Project · Dec 2026",
    name: "Doc Assistant",
    org: "Document Assistant",
    role: "Multi-Company RAG for Small Businesses",
    hp: 150,
    location: "Personal project",
    dates: "Dec 2026",
    rarity: "Holo Rare",
    moves: [
      {
        name: "Page Cite",
        cost: ["electric", "psychic"],
        damage: "90",
        text: "Answers questions in English or Hindi and cites the exact page each fact came from.",
      },
      {
        name: "Row Guard",
        cost: ["steel", "steel", "electric"],
        damage: "140",
        text: "Postgres row-level security keeps every company and folder apart. Zero leaks in tests.",
      },
    ],
    weakness: "Messy scans",
    resistance: "Made-up facts −50",
    retreat: 1,
    flavor: "Shows you the page, or tells you it isn't there.",
    stack: ["FastAPI", "Next.js 16", "pgvector", "Gemini", "PostgreSQL", "Voyage AI", "Redis", "Celery", "Docker", "Playwright"],
    bullets: [
      "Built a multi-company document assistant with Python/FastAPI, Next.js 16 and PostgreSQL that answers questions in English and Hindi over PDFs, scans, photos, Word and Excel files, and cites the exact source page.",
      "Combined keyword search (BM25) and meaning search (pgvector) with reciprocal rank fusion and Voyage reranking; Gemini reads scans and writes the answers.",
      "Isolated companies with PostgreSQL row-level security and folder permissions, with audit logs, answer tracing and tests for instructions hidden inside documents.",
      "Measured it on 120 questions over fictional documents: on the 80 held out, search found the source every time, 64 of 67 answerable questions were answered correctly, and nobody was shown a file they may not see.",
      "Set up GitHub Actions with 560+ service and evaluation tests, Playwright, CodeQL and secret scanning, plus a replay of the whole evaluation that fails if search gets worse or a file leaks.",
    ],
    links: {
      repo: "https://github.com/vatsalgupta23/enterprise-rag-custom",
    },
  },
  {
    id: "advisor-desk",
    number: "007",
    type: "electric",
    stage: "Project · Fall 2026",
    name: "Advisor Desk",
    org: "Advisor Desk",
    role: "Portfolio Tool for Financial Advisors",
    hp: 130,
    location: "Personal project",
    dates: "Fall 2026",
    rarity: "Holo Rare",
    moves: [
      {
        name: "Founder Lens",
        cost: ["electric", "fire"],
        damage: "70",
        text: "Shows a founder's vesting, company runway and how much wealth sits in one company.",
      },
      {
        name: "Rebalance Bolt",
        cost: ["electric", "electric", "steel"],
        damage: "110",
        text: "Lists the trades that bring a portfolio back to target; imports holdings from CSV.",
      },
    ],
    weakness: "Stale quotes",
    resistance: "Concentration −30",
    retreat: 2,
    flavor: "Flags the client who needs a call before they call you.",
    stack: ["NestJS", "GraphQL", "Next.js 16", "PostgreSQL", "TypeORM", "React 19", "TypeScript", "Jest"],
    bullets: [
      "Built a portfolio tool for financial advisors with a NestJS 11 GraphQL API (code-first, DataLoader batching), TypeORM migrations on PostgreSQL 16 and a Next.js 16 / React 19 front end using Server Components and Server Actions.",
      "Added a founder view for startup clients covering equity vesting, cash runway and private-company concentration, plus a \"Needs attention\" list that flags 83(b) deadlines, concentrated positions, off-target portfolios and overdue follow-ups.",
      "Shipped planning tools: daily value-history snapshots with an SVG chart, target allocations with rebalancing trades, client notes and tasks with undo, and an all-or-nothing CSV holdings import with a row-by-row preview.",
      "Hardened for production with per-advisor accounts and HttpOnly sessions, row locks on concurrent writes, rate limits, a nonce-based CSP, and a GitHub Actions pipeline running unit and end-to-end tests against Postgres, CodeQL and secret scanning.",
    ],
    links: {
      repo: "https://github.com/vatsalgupta23/advisor-desk",
      live: "https://advisor-desk-ten.vercel.app",
    },
  },
  {
    id: "startup-trading",
    number: "006",
    type: "water",
    stage: "Project · Fall 2026",
    name: "Startup Trade",
    org: "StartupTrading",
    role: "Fractional Startup Investing Platform",
    hp: 110,
    location: "Personal project",
    dates: "Fall 2026",
    rarity: "Rare",
    moves: [
      {
        name: "Fraction Split",
        cost: ["water"],
        damage: "40",
        text: "Invest from $100 in SPV units; the cap table shows each investor's slice.",
      },
      {
        name: "Limit Guard",
        cost: ["water", "steel", "electric"],
        damage: "90",
        text: "Enforces Reg CF investor limits, round caps and the 48-hour cancel cutoff.",
      },
    ],
    weakness: "Thin liquidity",
    resistance: "Overinvesting −30",
    retreat: 1,
    flavor: "A slice of a startup's cap table, from $100.",
    stack: ["Next.js 15", "TypeScript", "PostgreSQL", "Prisma", "React 19", "Tailwind CSS", "Neon", "Vercel"],
    bullets: [
      "Built a full-stack startup investing MVP in Next.js 15, React 19 and TypeScript where investors buy fractional units of a per-startup crowdfunding SPV that sits as one holder on the company's cap table.",
      "Modeled users, raises, investments and a waitlist in Prisma, with server actions that enforce Regulation Crowdfunding rules: 12-month investor limits, round allocation, minimums and the 48-hour cancellation cutoff.",
      "Shipped investor, founder and admin flows: browse and filter raises, invest with live ownership math, track a portfolio with 1-year resale dates, submit a raise, and approve listings from a review queue.",
      "Deployed on Vercel with Neon Postgres and migrations on every deploy, behind a GitHub Actions pipeline (lint, tests, CodeQL, secret scanning) and hardened with signed HttpOnly sessions, a nonce-based CSP, rate limiting and serializable transactions.",
    ],
    links: {
      repo: "https://github.com/vatsalgupta23/startup-trading",
      live: "https://startup-trading.vercel.app",
    },
  },
  {
    id: "microfrontend",
    number: "005",
    type: "psychic",
    stage: "Project · Spring 2026",
    name: "Plugin Platform",
    org: "Context-Driven UI Framework",
    role: "Micro-frontend Plugin Platform",
    hp: 140,
    location: "Personal project",
    dates: "Spring 2026",
    rarity: "Holo Rare",
    moves: [
      {
        name: "Module Federation",
        cost: ["psychic", "psychic"],
        damage: "80",
        text: "Loads remote plugin apps into a shared Angular 19 host at runtime.",
      },
      {
        name: "Tenant Shift",
        cost: ["psychic", "steel", "electric"],
        damage: "130",
        text: "Registry + admin flow configures plugins per tenant, no host rebuild needed.",
      },
    ],
    weakness: "Version skew",
    resistance: "Rebuilds −50",
    retreat: 2,
    flavor: "New plugins load into the running host without a rebuild.",
    stack: ["Angular 19", "TypeScript", "Angular Material", "Module Federation", "RxJS", "Java 17", "Quarkus", "Maven"],
    bullets: [
      "Designed a multi-tenant micro-frontend platform using Angular 19, TypeScript, Angular Material and Module Federation, letting remote plugin apps load dynamically into a shared host at runtime.",
      "Built a configurable plugin registry and admin workflow covering tenant metadata, remote module registration, plugin bundles, asset uploads, runtime configuration and lifecycle management, all without rebuilding the host.",
      "Implemented dynamic module loading, schema-driven UI configuration and event-driven host/remote communication with RxJS, Observables, Custom Events and shared runtime context.",
      "Integrated with a Java 17 / Quarkus backend over REST for plugin registration, CRUD, configuration persistence, file uploads and injection-history tracking, built with Maven.",
    ],
  },
];

/** Card numbers run through experience, then projects: 001, 002, ... */
function renumberCards() {
  [...experience, ...projects].forEach((c, i) => {
    c.number = String(i + 1).padStart(3, "0");
  });
}
renumberCards();

export const SET_TOTAL = String(experience.length + projects.length).padStart(3, "0");

export const activities = [
  {
    title: "Scholarship Chairman",
    org: "Kappa Sigma · Michigan State University",
    dates: "Sep 2022 – Aug 2026",
  },
  {
    title: "Dean's List Award",
    org: "MSU College of Engineering",
    dates: "",
  },
];
