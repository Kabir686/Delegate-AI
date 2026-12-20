/** Numbers for the dashboard, worked out from the saved sessions (pure functions, easy to test). */
import type { Saved, ToolId } from "./sessions";

type ScoreData = { percent?: number; total?: number; max_total?: number; award?: string; card?: { criterion?: string; score?: number; max?: number }[] };
type ResearchData = { source_coverage?: number; claims?: { status?: string }[] };

export type ScorePoint = { id: string; date: string; percent: number; award: string; title: string };
export type CriterionLine = { criterion: string; latest: number; max: number; first: number | null };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const oldestFirst = (list: Saved[]) => [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export function scoreHistory(sessions: Saved[]): ScorePoint[] {
  return oldestFirst(sessions.filter((s) => s.tool === "score")).flatMap((s) => {
    const d = s.data as ScoreData;
    const percent = num(d?.percent);
    return percent === null ? [] : [{ id: s.id, date: s.createdAt, percent, award: String(d.award ?? ""), title: s.title }];
  });
}

/** Latest score per rubric criterion, with the first score for comparison. */
export function criteriaProgress(sessions: Saved[]): CriterionLine[] {
  const scored = oldestFirst(sessions.filter((s) => s.tool === "score" && Array.isArray((s.data as ScoreData)?.card)));
  if (!scored.length) return [];
  const card = (s: Saved) => ((s.data as ScoreData).card ?? []);
  const first = card(scored[0]);
  return card(scored[scored.length - 1]).flatMap((c) => {
    const latest = num(c.score);
    const max = num(c.max);
    if (!c.criterion || latest === null || !max) return [];
    const before = scored.length > 1 ? num(first.find((f) => f.criterion === c.criterion)?.score) : null;
    return [{ criterion: c.criterion, latest, max, first: before }];
  });
}

export type Summary = {
  total: number;
  thisWeek: number;
  byTool: Record<ToolId, number>;
  latestScore: ScorePoint | null;
  scoreChange: number | null;   // latest minus first chair score, in points of percent
  avgCoverage: number | null;   // average research source coverage
  streakDays: number;           // days in a row (up to today) with at least one session
};

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function summarise(sessions: Saved[], now = new Date()): Summary {
  const byTool: Record<ToolId, number> = { debate: 0, analyse: 0, research: 0, score: 0 };
  sessions.forEach((s) => { byTool[s.tool] += 1; });
  const weekAgo = now.getTime() - 7 * 86_400_000;
  const scores = scoreHistory(sessions);
  const coverage = sessions.filter((s) => s.tool === "research")
    .map((s) => num((s.data as ResearchData)?.source_coverage)).filter((v): v is number => v !== null);

  const days = new Set(sessions.map((s) => dayKey(new Date(s.createdAt))));
  let streakDays = 0;
  const cursor = new Date(now);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1); // a streak can continue from yesterday
  while (days.has(dayKey(cursor))) { streakDays += 1; cursor.setDate(cursor.getDate() - 1); }

  return {
    total: sessions.length,
    thisWeek: sessions.filter((s) => Date.parse(s.createdAt) >= weekAgo).length,
    byTool,
    latestScore: scores.at(-1) ?? null,
    scoreChange: scores.length > 1 ? scores[scores.length - 1].percent - scores[0].percent : null,
    avgCoverage: coverage.length ? Math.round(coverage.reduce((a, b) => a + b, 0) / coverage.length) : null,
    streakDays,
  };
}
