import { z } from "zod";
import { short, TOPIC } from "./api";

export const MAX_TURNS = 14; // 7 questions and 7 answers
const text = (label: string, max: number) => z.string().trim().min(1, `${label} is empty.`).max(max, `${label} is too long.`);

/** Shared by /api/debate and /api/debrief. Only "user" and "assistant" turns are accepted. */
export const debateSchema = z.object({
  country: short("Your country"),
  opponent: short("Opponent"),
  committee: short("Committee"),
  topic: short("Topic", TOPIC),
  level: z.enum(["easy", "normal", "hard"]).default("normal"),
  weak_points: z.array(z.object({
    quote: z.string().max(500).default(""),
    problem: z.string().max(1000).default(""),
    attack: z.string().max(1000).default(""),
  })).min(1, "Find the weak points first.").max(5),
  transcript: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: text("A debate turn", 2000),
  })).max(MAX_TURNS, "The debate is over: ask for your debrief."),
});
