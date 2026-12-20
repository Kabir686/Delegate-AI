"use client";

import Link from "next/link";
import { addExamples, hasExamples, removeExamples } from "@/lib/examples";
import { criteriaProgress, scoreHistory, summarise } from "@/lib/stats";
import { CriteriaBars, ScoreTrend } from "./Charts";
import { NAV } from "./AppNav";
import { TOOL_NAMES } from "./Results";
import { useSessions } from "./useSessions";

const TOOLS = [
  { href: "/practice/debate", title: "Debate an opponent", text: "Get questioned on the weak points of your speech, then debriefed." },
  { href: "/practice/research", title: "Check your research", text: "Flag claims in your position paper that need a source." },
  { href: "/practice/chair", title: "Get a chair score", text: "Score a session with the rubric and track your progress." },
];
const iconFor = (href: string) => NAV.find((n) => n.href === href)?.icon;

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="tile">
      <span className="tile-label">{label}</span>
      <span className="tile-value">{value}</span>
      {note && <span className="tile-note">{note}</span>}
    </div>
  );
}

const ago = (iso: string) => {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
};

export default function DashboardView() {
  const sessions = useSessions();
  if (sessions === null) return <div className="card"><p className="hint">Loading your sessions…</p></div>;

  const s = summarise(sessions);
  const scores = scoreHistory(sessions);
  const criteria = criteriaProgress(sessions);
  const examples = hasExamples(sessions);

  return (
    <div className="dash">
      <div className="quick">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="quick-card">
            <span className="quick-icon">{iconFor(t.href)}</span>
            <span><strong>{t.title}</strong><span>{t.text}</span></span>
          </Link>
        ))}
      </div>

      <div className="tiles">
        <Tile label="Sessions saved" value={String(s.total)} note={`${s.thisWeek} this week`} />
        <Tile label="Latest chair score" value={s.latestScore ? `${s.latestScore.percent}%` : "–"}
          note={s.latestScore ? s.latestScore.award : "Score a session to start"} />
        <Tile label="Change since first score" value={s.scoreChange === null ? "–" : `${s.scoreChange > 0 ? "+" : ""}${s.scoreChange} pts`}
          note={s.scoreChange === null ? "Needs two chair scores" : `Across ${scores.length} chair scores`} />
        <Tile label="Practice streak" value={`${s.streakDays} ${s.streakDays === 1 ? "day" : "days"}`}
          note={s.avgCoverage === null ? "Days in a row with a saved session" : `Research sourced: ${s.avgCoverage}% on average`} />
      </div>

      {scores.length ? (
        <div className="chart-grid">
          <div className="card"><ScoreTrend points={scores} /></div>
          <div className="card"><CriteriaBars lines={criteria} /></div>
        </div>
      ) : (
        <div className="card empty-card">
          <h3>Your progress will show here</h3>
          <p>Score a practice session with the Chair and save it. Each saved score adds a point to your progress chart, so you can see what improved before the conference.</p>
          <div className="btn-row tight" style={{ justifyContent: "center" }}>
            <Link href="/practice/chair" className="btn">Score a session</Link>
            <button type="button" className="btn secondary" onClick={addExamples}>Preview with example data</button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="chart-head">
          <h3>Recent sessions</h3>
          {sessions.length > 0 && <Link href="/history" className="link-btn">See all</Link>}
        </div>
        {sessions.length === 0 ? (
          <p className="hint">Nothing saved yet. Run any tool and click “Save”.</p>
        ) : (
          <ul className="recent">
            {sessions.slice(0, 6).map((x) => (
              <li key={x.id}>
                <Link href={`/history#${x.id}`}>
                  <span className="recent-tool">{TOOL_NAMES[x.tool]}</span>
                  <span className="recent-title">{x.title}</span>
                  <span className="hint">{ago(x.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {examples && (
          <p className="hint" style={{ marginTop: "0.75rem" }}>
            Example data is shown. <button type="button" className="link-btn" onClick={removeExamples}>Remove examples</button>
          </p>
        )}
      </div>
    </div>
  );
}
