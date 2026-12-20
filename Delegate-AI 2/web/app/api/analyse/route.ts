import { z } from "zod";
import { analyseSpeech } from "@/lib/agents";
import { handle, long, short, TOPIC } from "@/lib/api";

export const maxDuration = 60; // seconds (Vercel function time limit)

const schema = z.object({
  speech: long("Speech"),
  country: short("Your country"),
  opponent: short("Opponent"),
  committee: short("Committee"),
  topic: short("Topic", TOPIC),
  n_points: z.number().int().min(1).max(5).default(3),
});

export async function POST(req: Request) {
  return handle(req, schema, async (b) => ({
    weak_points: await analyseSpeech(
      { country: b.country, opponent: b.opponent, committee: b.committee, topic: b.topic },
      b.speech, b.n_points,
    ),
  }));
}
