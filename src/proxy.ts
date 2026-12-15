import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/**
 * Every route needs a signed-in user except the sign-in page.
 *
 * This is the first line of defence only: pages, layouts and server actions
 * check the session again themselves (`auth()` / `requireUser()`), as Clerk
 * recommends. We match paths by hand instead of `createRouteMatcher`, which is
 * deprecated in @clerk/nextjs 7.
 */
function isPublic(pathname: string) {
  return pathname === "/sign-in" || pathname.startsWith("/sign-in/");
}

export default clerkMiddleware(
  async (auth, req) => {
    const { pathname, search } = req.nextUrl;
    if (isPublic(pathname)) return;

    // Server actions answer for themselves ("You're signed out…") instead of
    // receiving a redirect they can't follow. Each action calls requireUser().
    if (req.method === "POST" && req.headers.has("next-action")) return;

    const { userId } = await auth();
    if (userId) return;

    const signIn = new URL("/sign-in", req.url);
    if (pathname !== "/") signIn.searchParams.set("redirect_url", pathname + search);
    return NextResponse.redirect(signIn);
  },
  { signInUrl: "/sign-in" },
);

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
    // Always run for Clerk-specific frontend API routes
    "/__clerk/(.*)",
  ],
};
