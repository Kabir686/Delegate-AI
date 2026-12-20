import { debateTurn } from "@/lib/agents";
import { handle } from "@/lib/api";
import { debateSchema } from "@/lib/debate-schema";
import { REFUSAL, WRITE_FOR_ME } from "@/lib/guardrails";

export const maxDuration = 60;

export async function POST(req: Request) {
  return handle(req, debateSchema, async (b) => {
    const last = b.transcript.at(-1);
    // Guardrail 1: a "write it for me" answer is refused before the AI sees it,
    // and the student has to answer the same question themselves.
    if (last?.role === "user" && WRITE_FOR_ME.test(last.content)) {
      return { refused: true, reply: REFUSAL, blocked: false };
    }
    const ctx = { country: b.country, opponent: b.opponent, committee: b.committee, topic: b.topic };
    return { refused: false, ...(await debateTurn(ctx, b.weak_points, b.level, b.transcript)) };
  });
}
