import { z } from "zod";
import { scoreSession } from "@/lib/agents";
import { handle, LONG, long, short, TOPIC } from "@/lib/api";

export const maxDuration = 60;

// Only the student's own words are accepted. The browser can never send
// "system" or "assistant" messages, so it cannot rewrite the Chair's rules.
const schema = z.object({
  country: short("Your country"),
  committee: short("Committee"),
  topic: short("Topic", TOPIC),
  other_countries: z.string().max(TOPIC, "Other countries is too long.").default(""),
  speech: long("Opening speech"),
  answers: z.array(z.string().max(LONG, "An answer is too long.")).max(30, "Too many answers (max 30).").default([]),
});

export async function POST(req: Request) {
  return handle(req, schema, (b) => {
    const ctx = {
      country: b.country, committee: b.committee, topic: b.topic,
      otherCountries: b.other_countries.trim() || "other delegations",
    };
    const turns = [
      `[Opening speech - delegate of ${ctx.country}]: ${b.speech}`,
      ...b.answers.map((a) => a.trim()).filter(Boolean).map((a) => `[Answer - delegate of ${ctx.country}]: ${a}`),
    ];
    return scoreSession(ctx, turns);
  });
}
