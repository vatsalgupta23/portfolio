import { connection } from "next/server";
import { ClassicSite } from "@/components/ClassicSite";
import { BinderMount } from "@/binder/BinderMount";
import { Poster } from "@/binder/Poster";

// cacheComponents would otherwise reject a page that blocks on connection()
// outside <Suspense>. Blocking is intended: a prerendered static shell would
// ship Next's scripts without the per-request CSP nonce.
export const instant = false;

export default async function Home() {
  // Render per request so the proxy's CSP nonce reaches Next's scripts.
  await connection();

  // The 2D site is always rendered. When the <head> script has set
  // html[data-view="3d"], CSS hides it visually and shows the poster and text
  // bar until the lazily loaded 3D scene takes over.
  return (
    <>
      {/* Poster first so its text bar is the first tab stop in the 3D view. */}
      <Poster />
      <ClassicSite enhance />
      <BinderMount />
    </>
  );
}
