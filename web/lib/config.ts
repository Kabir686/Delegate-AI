/**
 * All settings come from environment variables (Vercel: Settings ->
 * Environment Variables, locally: .env.local). Nothing secret is in the code.
 */

/**
 * PROVIDER=api uses a real AI model; PROVIDER=mock returns fixed example
 * replies (no key needed). If PROVIDER is not set, a real model is used
 * whenever API_KEY is set, so a deployment never shows fake results by accident.
 */
export function resolveProvider(env: Record<string, string | undefined>): string {
  return (env.PROVIDER || "").trim().toLowerCase() || (env.API_KEY?.trim() ? "api" : "mock");
}
const provider = resolveProvider(process.env);

/**
 * Which request format the AI provider speaks:
 *   "responses" - the Responses API (POST /v1/responses). Perplexity needs
 *                 this: it no longer accepts chat completions.
 *   "chat"      - chat completions (OpenAI, Mistral, Gemini...).
 * API_STYLE sets it; otherwise Perplexity gets "responses" and others "chat".
 */
export function resolveApiStyle(env: Record<string, string | undefined>): "responses" | "chat" {
  const style = (env.API_STYLE || "").trim().toLowerCase();
  if (style === "responses" || style === "chat") return style;
  return /perplexity\.ai/i.test(env.BASE_URL || "") ? "responses" : "chat";
}
const clean = (v?: string) => (v ?? "").trim().replace(/^["']|["']$/g, "").trim();

export const config = {
  provider,
  /** True when results are fixed examples, not an analysis of the student's text. */
  demo: provider === "mock",
  apiKey: clean(process.env.API_KEY),
  model: clean(process.env.MODEL),
  baseUrl: clean(process.env.BASE_URL).replace(/\/+$/, "") || undefined,
  apiStyle: resolveApiStyle(process.env),
  requireSignIn: (process.env.REQUIRE_SIGN_IN || "").toLowerCase() === "true",
};

/**
 * Clerk keys, cleaned up (spaces or quotes pasted by mistake are removed).
 * Clerk is switched on only when BOTH keys are set, look valid and belong to
 * the same Clerk instance type (both test or both live). Otherwise sign-in
 * is switched off and the rest of the site keeps working.
 */
const tidy = (v?: string) => (v ?? "").trim().replace(/^["']|["']$/g, "").trim();
export const clerkPublishableKey = tidy(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
// Clerk reads CLERK_SECRET_KEY from the environment itself, so it is checked
// exactly as written: stray spaces or quotes there switch sign-in off.
export const clerkSecretKey = process.env.CLERK_SECRET_KEY ?? "";

export function clerkKeysProblem(pk: string, sk: string): string {
  if (!pk && !sk) return "not set";
  if (!pk) return "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is missing";
  if (!sk) return "CLERK_SECRET_KEY is missing";
  const pkMode = /^pk_(test|live)_[A-Za-z0-9+/=_-]+$/.exec(pk)?.[1];
  const skMode = /^sk_(test|live)_[A-Za-z0-9]+$/.exec(sk)?.[1];
  if (!pkMode) return "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY does not look like a pk_test_/pk_live_ key";
  if (!skMode) {
    return tidy(sk) !== sk
      ? "CLERK_SECRET_KEY has spaces or quotes around it; paste only the key"
      : "CLERK_SECRET_KEY does not look like an sk_test_/sk_live_ key";
  }
  if (pkMode !== skMode) return `the keys do not match (publishable is ${pkMode}, secret is ${skMode})`;
  return "";
}

export const clerkProblem = clerkKeysProblem(clerkPublishableKey, clerkSecretKey);
export const clerkEnabled = clerkProblem === "";

export class ConfigError extends Error {}
