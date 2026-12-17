import Link from "next/link";
import { connection } from "next/server";

// cacheComponents: allow this route to block on connection() (see page.tsx).
export const instant = false;

export default async function NotFound() {
  // Render per request (like the home page) so the proxy's CSP nonce reaches
  // Next's scripts; a prerendered 404 would ship un-nonced scripts.
  await connection();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-24 sm:px-6">
      <div className="border-t-2 border-foreground pt-3">
        <h1 className="font-serif text-4xl font-semibold sm:text-5xl">Page not found</h1>
        <p className="mt-4 text-muted">There is nothing at this address.</p>
        <Link href="/" className="mt-6 inline-block underline underline-offset-4 hover:text-muted">
          Back to the home page
        </Link>
      </div>
    </main>
  );
}
