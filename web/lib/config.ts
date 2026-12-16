/**
 * All settings come from environment variables (Vercel: Settings ->
 * Environment Variables, locally: .env.local). Nothing secret is in the code.
 */

export const config = {
  provider: (process.env.PROVIDER || "mock").toLowerCase(),
  apiKey: process.env.API_KEY || "",
  model: process.env.MODEL || "",
  baseUrl: process.env.BASE_URL || undefined,
  requireSignIn: (process.env.REQUIRE_SIGN_IN || "").toLowerCase() === "true",
};

/** Clerk is switched on only when BOTH keys are set. */
export const clerkEnabled = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

export class ConfigError extends Error {}
