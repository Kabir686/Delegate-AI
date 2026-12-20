/** Shared helpers for the API routes: validation, sign-in check, errors. */
import { NextResponse } from "next/server";
import { z } from "zod";
import { clerkEnabled, config, ConfigError } from "./config";

export const SHORT = 120;
export const TOPIC = 300;
export const LONG = 20_000;

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
export const short = (label: string, max = SHORT) =>
  z.string({ error: `${label} is missing.` }).transform(clean)
    .pipe(z.string().min(1, `${label} is missing.`).max(max, `${label} is too long.`));
export const long = (label: string, min = 20) =>
  z.string({ error: `${label} is missing.` }).transform((s) => s.trim())
    .pipe(z.string().min(min, `${label} is missing or too short.`).max(LONG, `${label} is too long (max ${LONG.toLocaleString()} characters).`));

export function fail(status: number, detail: string) {
  return NextResponse.json({ detail }, { status });
}

/** If REQUIRE_SIGN_IN=true (and Clerk is set up), only signed-in users can run the tools. */
async function checkSignIn(): Promise<NextResponse | null> {
  if (!clerkEnabled || !config.requireSignIn) return null;
  try {
    const { auth } = await import("@clerk/nextjs/server");
    const { userId } = await auth();
    return userId ? null : fail(401, "Please sign in to use the practice tools.");
  } catch (err) {
    console.error("Sign-in check failed:", err);
    return fail(503, "Sign-in is not working on the server right now. Please try again later.");
  }
}

/** Validate the body, run the agent and turn any failure into a clean error. */
export async function handle<T extends z.ZodType>(req: Request, schema: T, run: (body: z.infer<T>) => Promise<unknown>) {
  const denied = await checkSignIn();
  if (denied) return denied;

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return fail(400, "The request was not valid JSON.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const msgs = [...new Set(parsed.error.issues.map((i) => i.message))];
    return fail(422, msgs.join(" "));
  }

  try {
    const result = await run(parsed.data);
    // Tell the page when these are fixed demo replies, so it can say so.
    return NextResponse.json(result && typeof result === "object" ? { ...result, demo: config.demo } : result);
  } catch (err) {
    if (err instanceof ConfigError) {
      console.error("Configuration error:", err.message);
      return fail(503, `The server is not set up yet. ${err.message}`);
    }
    console.error("Agent failed:", err);
    return fail(502, "The AI could not finish this request. Please try again in a moment.");
  }
}
