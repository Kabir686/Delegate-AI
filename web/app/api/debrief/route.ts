import { debrief } from "@/lib/agents";
import { handle } from "@/lib/api";
import { debateSchema } from "@/lib/debate-schema";

export const maxDuration = 60;

export async function POST(req: Request) {
  return handle(req, debateSchema, async (b) => {
    const ctx = { country: b.country, opponent: b.opponent, committee: b.committee, topic: b.topic };
    const { reply, blocked } = await debrief(ctx, b.weak_points, b.level, b.transcript);
    return { debrief: reply, blocked };
  });
}
