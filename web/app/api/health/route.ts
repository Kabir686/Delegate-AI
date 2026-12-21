import { NextResponse } from "next/server";
import { clerkEnabled, clerkProblem, config } from "@/lib/config";
import { AGENT_VERSION } from "@/lib/prompts";

export const dynamic = "force-dynamic";

// Shows what is configured (never the values), to help check a deployment.
export function GET() {
  return NextResponse.json({
    status: "ok",
    version: AGENT_VERSION,
    provider: config.provider,
    ai: config.demo
      ? "DEMO MODE: fixed example replies. Set PROVIDER=api, API_KEY and MODEL for real results."
      : "real model",
    model: config.model || null,
    api_style: config.demo ? null : config.apiStyle,
    api_key_set: Boolean(config.apiKey),
    sign_in: clerkEnabled ? (config.requireSignIn ? "required" : "optional") : "off",
    ...(clerkEnabled ? {} : { sign_in_off_because: clerkProblem }),
  });
}
