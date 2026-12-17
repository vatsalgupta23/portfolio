import type { Metadata } from "next";
import { Archivo, Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { VIEW_SCRIPT } from "./view-script";

const body = IBM_Plex_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono-face",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const serif = Fraunces({
  variable: "--font-serif",
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
});

// Bold grotesk used only inside the trading cards.
const cardFace = Archivo({
  variable: "--font-card",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Vatsal Gupta",
  description:
    "Vatsal Gupta studies computer science at Michigan State and builds web, mobile and backend software.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The proxy sets x-nonce per request (src/proxy.ts); every route renders per
  // request (connection() + instant = false), so this is always present
  // outside the build. Without it the inline script would be blocked by the
  // CSP, which only costs the 3D view, never the 2D site.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    // The <head> script adds data-view / data-binder before hydration.
    <html
      lang="en"
      className={`${body.variable} ${mono.variable} ${serif.variable} ${cardFace.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Runs before first paint: picks the 3D or 2D view (src/app/view-script.ts). */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: VIEW_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
