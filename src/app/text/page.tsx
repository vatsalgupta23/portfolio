import type { Metadata } from "next";
import { connection } from "next/server";
import { ClassicSite } from "@/components/ClassicSite";

export const metadata: Metadata = {
  title: "Vatsal Gupta · Text version",
};

// Same per-request treatment as the home page (see src/app/page.tsx): the
// CSP nonce only reaches Next's scripts when the page renders per request.
export const instant = false;

/** The plain 2D site, always, with no 3D code. */
export default async function TextPage() {
  await connection();
  return <ClassicSite />;
}
