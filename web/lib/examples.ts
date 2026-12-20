/** Example Chair scores, so a new user can see what the dashboard looks like. */
import rubric from "./rubric.json";
import { importSessions, loadSessions, type Saved } from "./sessions";

const PLAN = [
  { daysAgo: 21, scores: [5, 7, 4, 3, 7] },
  { daysAgo: 14, scores: [6, 7, 5, 4, 8] },
  { daysAgo: 7, scores: [7, 8, 6, 6, 8] },
  { daysAgo: 2, scores: [8, 8, 7, 7, 9] },
];

function band(percent: number) {
  return [...rubric.awards].sort((a, b) => b.min_percent - a.min_percent).find((a) => percent >= a.min_percent)?.award ?? "";
}

export function addExamples(): number {
  const now = Date.now();
  const sessions: Saved[] = PLAN.map((p, i) => {
    const card = rubric.criteria.map((c, j) => ({ criterion: c.name, score: p.scores[j], max: c.max, evidence: "Example data.", work_on: "Example data." }));
    const total = card.reduce((a, c) => a + c.score, 0);
    const max = card.reduce((a, c) => a + c.max, 0);
    const percent = Math.round((100 * total) / max);
    return {
      id: `example-${i}`, tool: "score", title: "Example · Egypt · Security Council",
      createdAt: new Date(now - p.daysAgo * 86_400_000).toISOString(),
      data: { card, total, max_total: max, percent, award: band(percent), overall: "Example data to preview the dashboard.", example: true },
    };
  });
  return importSessions(sessions);
}

export const hasExamples = (list: Saved[]) => list.some((s) => s.id.startsWith("example-"));

export function removeExamples() {
  const keep = loadSessions().filter((s) => !s.id.startsWith("example-"));
  localStorage.setItem("delegateAiSessions", JSON.stringify(keep));
  window.dispatchEvent(new Event("delegate-ai-sessions"));
}
