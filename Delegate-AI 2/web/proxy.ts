/**
 * Runs before API requests only. When Clerk is set up it attaches the
 * signed-in user so the API can check REQUIRE_SIGN_IN. Pages do not go
 * through here, so a Clerk problem can never take the website down: if
 * anything goes wrong, the request simply continues without sign-in.
 */
import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkEnabled, clerkProblem, clerkPublishableKey } from "./lib/config";

if (!clerkEnabled && clerkProblem !== "not set") {
  console.warn(`Clerk sign-in is off: ${clerkProblem}.`);
}

const withClerk = clerkEnabled
  ? clerkMiddleware({ publishableKey: clerkPublishableKey }) // secret key is read from CLERK_SECRET_KEY
  : null;

export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  if (!withClerk) return NextResponse.next();
  try {
    return await withClerk(req, event);
  } catch (err) {
    console.error("Clerk middleware failed; continuing without sign-in:", err);
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/api/:path*"],
};
