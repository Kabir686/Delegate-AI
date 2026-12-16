/**
 * The three agents for the website. Same logic as the Python version:
 * the AI does the reading, code checks the AI's work (statuses, score
 * ranges, maths, golden rule) so the results are always well-formed.
 */
import { guardText } from "./guardrails";
import { askJson, type Message } from "./llm";
import { analysePrompt, chairScorePrompt, chairSystemPrompt, checkPrompt, type Ctx } from "./prompts";
import rubric from "./rubric.json";
import { wikipediaSearch, type Lookup } from "./tools";

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const objects = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is Record<string, unknown> => !!x && typeof x === "object");

// ---------------------------------------------------------------------------
// Agent 1 - Opposing Delegate: find the weak points in a speech
// ---------------------------------------------------------------------------
export type WeakPoint = { quote: string; problem: string; attack: string };

export async function analyseSpeech(ctx: Ctx, speech: string, nPoints = 3): Promise<WeakPoint[]> {
  const data = await askJson([{ role: "user", content: analysePrompt(ctx, speech, nPoints) }], "analyse", "weak_points");
  return objects(data.weak_points).map((wp) => ({
    quote: str(wp.quote),
    problem: guardText(wp.problem),
    attack: guardText(wp.attack),
  }));
}

// ---------------------------------------------------------------------------
// Agent 3 - Research Checker: flag claims, then look them up
// ---------------------------------------------------------------------------
export const STATUSES = ["ok", "needs_source", "possibly_outdated", "check_accuracy"] as const;
export type Status = (typeof STATUSES)[number];
export type Claim = {
  text: string; type: string; has_source: boolean; status: Status;
  why: string; search_query: string; lookups: Lookup[];
};

export async function checkResearch(ctx: Ctx, paper: string) {
  const today = new Date().toISOString().slice(0, 10);
  const data = await askJson([{ role: "user", content: checkPrompt(ctx, paper, today) }], "check_claims", "claims", 0.2);
  const claims: Claim[] = objects(data.claims).map((c) => {
    const status = (STATUSES as readonly string[]).includes(str(c.status)) ? (c.status as Status) : "needs_source";
    return {
      text: str(c.text), type: str(c.type), has_source: c.has_source === true, status,
      why: guardText(c.why), search_query: str(c.search_query).slice(0, 120), lookups: [],
    };
  });

  // Tool use: look up every flagged claim, in parallel.
  await Promise.all(claims.map(async (c) => {
    if (c.status !== "ok" && c.search_query) c.lookups = await wikipediaSearch(c.search_query);
  }));

  const sourced = claims.filter((c) => c.has_source).length;
  const coverage = claims.length ? Math.round((100 * sourced) / claims.length) : 0;
  return { claims, source_coverage: coverage };
}

// ---------------------------------------------------------------------------
// Agent 2 - Chair: score the session with the rubric
// ---------------------------------------------------------------------------
export type ScoreLine = { criterion: string; score: number; max: number; evidence: string; work_on: string };

export async function scoreSession(ctx: Ctx, studentTurns: string[]) {
  const rubricText = rubric.criteria.map((c) => `- ${c.name} (max ${c.max}): ${c.description}`).join("\n");
  const messages: Message[] = [
    { role: "system", content: chairSystemPrompt(ctx) },
    ...studentTurns.map((content) => ({ role: "user" as const, content })),
    { role: "user", content: chairScorePrompt(ctx, rubricText) },
  ];
  const data = await askJson(messages, "chair_score", "scores", 0.2);

  // Code checks the AI's work: known criteria only, scores clamped to range.
  const byName = new Map(objects(data.scores).map((s) => [str(s.criterion).trim().toLowerCase(), s]));
  const card: ScoreLine[] = rubric.criteria.map((c) => {
    const s = byName.get(c.name.toLowerCase()) ?? {};
    const n = Math.round(Number(s.score));
    return {
      criterion: c.name, max: c.max,
      score: Number.isFinite(n) ? Math.max(0, Math.min(n, c.max)) : 0,
      evidence: str(s.evidence), work_on: guardText(s.work_on),
    };
  });

  const total = card.reduce((a, c) => a + c.score, 0);
  const maxTotal = card.reduce((a, c) => a + c.max, 0);
  const percent = maxTotal ? Math.round((100 * total) / maxTotal) : 0;
  const award = [...rubric.awards].sort((a, b) => b.min_percent - a.min_percent)
    .find((a) => percent >= a.min_percent)?.award ?? "No award band";
  return { card, total, max_total: maxTotal, percent, award, overall: guardText(data.overall) };
}
