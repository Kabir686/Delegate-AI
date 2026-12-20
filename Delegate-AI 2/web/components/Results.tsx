/** How each tool's result is shown. Also used for saved sessions. */
import type { ToolId } from "@/lib/sessions";

type WeakPoint = { quote?: string; problem?: string; attack?: string };
type Lookup = { title?: string; url?: string };
type Claim = { text?: string; status?: string; why?: string; search_query?: string; lookups?: Lookup[] };
type ScoreLine = { criterion?: string; score?: number; max?: number; evidence?: string; work_on?: string };
type Data = Record<string, unknown>;

const STATUS: Record<string, [string, string]> = {
  ok: ["OK", "ok"],
  needs_source: ["Needs source", "warn"],
  possibly_outdated: ["Possibly out of date", "warn"],
  check_accuracy: ["Check accuracy", "bad"],
};
const ORDER = ["check_accuracy", "possibly_outdated", "needs_source", "ok"];

function safeUrl(url?: string) {
  try {
    const u = new URL(url ?? "");
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}
const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);

export function Analyse({ data, advice = true }: { data: Data; advice?: boolean }) {
  const points = list<WeakPoint>(data.weak_points);
  if (!points.length) return <p>No weak points were returned.</p>;
  return (
    <>
      {points.map((p, i) => (
        <div className="point" key={i}>
          <p><strong>{i + 1}. Weak point:</strong> “{p.quote}”</p>
          <p><strong>Why it is weak:</strong> {p.problem || "It needs more support."}</p>
          <p><strong>What an opposing delegate would ask:</strong> {p.attack}</p>
        </div>
      ))}
      {advice && <p>
        <strong>Before the conference:</strong> for each point, find a specific treaty, date or figure and its
        source, and prepare a short, concrete answer in your own words. Have 2–3 concrete solutions ready (who
        does what, by when) so you are not left with vague promises.
      </p>}
    </>
  );
}

function Research({ data }: { data: Data }) {
  const claims = list<Claim>(data.claims);
  const flagged = claims.filter((c) => c.status !== "ok").length;
  const sorted = [...claims].sort((a, b) => ORDER.indexOf(a.status ?? "") - ORDER.indexOf(b.status ?? ""));
  return (
    <>
      <p style={{ marginBottom: "1rem" }}>
        {claims.length} claims found · {String(data.source_coverage ?? 0)}% have a source in the paper ·{" "}
        <strong>{flagged} need attention</strong>.
      </p>
      {!claims.length && <p>No claims were found.</p>}
      {sorted.map((c, i) => {
        const [label, cls] = STATUS[c.status ?? ""] ?? STATUS.needs_source;
        const links = list<Lookup>(c.lookups).filter((r) => safeUrl(r.url));
        return (
          <div className="point" key={i}>
            <p><span className={`badge ${cls}`}>{label}</span></p>
            <p style={{ marginTop: "0.5rem" }}><strong>Claim:</strong> “{c.text}”</p>
            {c.why && <p><strong>Why:</strong> {c.why}</p>}
            {links.length > 0 ? (
              <>
                <p><strong>Start here:</strong></p>
                <ul>
                  {links.map((r, j) => (
                    <li key={j}><a href={safeUrl(r.url)} target="_blank" rel="noopener noreferrer">{r.title}</a></li>
                  ))}
                </ul>
              </>
            ) : (
              c.status !== "ok" && c.search_query && (
                <p><strong>Search for:</strong> “{c.search_query}” (then find a primary source).</p>
              )
            )}
          </div>
        );
      })}
      <p className="hint">
        Links are starting points, not proof. Find the original source (UN documents, government sites, reputable
        news) before citing.
      </p>
    </>
  );
}

function Score({ data }: { data: Data }) {
  const card = list<ScoreLine>(data.card);
  return (
    <>
      <p className="total">
        <strong>{String(data.total)} / {String(data.max_total)}</strong> ({String(data.percent)}%) ·{" "}
        {String(data.award || "No award band")}
      </p>
      {typeof data.overall === "string" && data.overall && <p style={{ marginBottom: "1rem" }}>{data.overall}</p>}
      {card.map((c, i) => (
        <div className="point" key={i}>
          <p><strong>{c.criterion}:</strong> {c.score} / {c.max}</p>
          <p><strong>Evidence:</strong> {c.evidence || "None given."}</p>
          <p><strong>Work on:</strong> {c.work_on || "None given."}</p>
        </div>
      ))}
    </>
  );
}

type Turn = { role?: string; content?: string; refused?: boolean };

function Debate({ data }: { data: Data }) {
  const ctx = (data.ctx ?? {}) as Record<string, string>;
  const transcript = list<Turn>(data.transcript).filter((t) => !t.refused);
  return (
    <>
      <p className="hint" style={{ marginBottom: "1rem" }}>
        {ctx.country} vs {ctx.opponent} · {ctx.committee} · level: {String(data.level ?? "normal")}
      </p>
      {typeof data.debrief === "string" && data.debrief && (
        <div className="debrief">
          <h4>Coach’s debrief</h4>
          <p className="pre">{data.debrief}</p>
        </div>
      )}
      <details className="transcript">
        <summary>Debate transcript ({transcript.length} turns)</summary>
        <div className="chat-log static">
          {transcript.map((t, i) => (
            <div key={i} className={`bubble ${t.role === "user" ? "me" : "them"}`}>
              <span className="who">{t.role === "user" ? ctx.country || "You" : ctx.opponent || "Opponent"}</span>
              <p className="pre">{t.content}</p>
            </div>
          ))}
        </div>
      </details>
      <details className="transcript">
        <summary>Weak points the agent targeted</summary>
        <Analyse data={{ weak_points: data.weak_points }} advice={false} />
      </details>
    </>
  );
}

export const TOOL_NAMES: Record<ToolId, string> = {
  debate: "Debate practice",
  analyse: "Weak points",
  research: "Research Checker",
  score: "Chair score",
};

export function ResultView({ tool, data }: { tool: ToolId; data: unknown }) {
  const d = (data && typeof data === "object" ? data : {}) as Data;
  if (tool === "debate") return <Debate data={d} />;
  if (tool === "analyse") return <Analyse data={d} />;
  if (tool === "research") return <Research data={d} />;
  return <Score data={d} />;
}
