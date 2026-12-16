/**
 * Runs before every page and API request. When Clerk is set up (both keys
 * in the environment) it attaches the signed-in user; otherwise it does
 * nothing, so the site still works without Clerk.
 */
import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const clerkOn = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
const withClerk = clerkMiddleware();

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  return clerkOn ? withClerk(req, event) : NextResponse.next();
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
