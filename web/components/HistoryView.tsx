"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { deleteSession, type ToolId } from "@/lib/sessions";
import { ResultView, TOOL_NAMES } from "./Results";
import { useSessions } from "./useSessions";

const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function summary(tool: ToolId, data: unknown): string {
  const d = (data ?? {}) as Record<string, unknown>;
  if (tool === "score") return `${d.percent ?? "?"}% · ${d.award ?? ""}`;
  if (tool === "research") {
    const claims = Array.isArray(d.claims) ? d.claims as { status?: string }[] : [];
    return `${claims.length} claims · ${claims.filter((c) => c.status !== "ok").length} flagged`;
  }
  if (tool === "debate") {
    const t = Array.isArray(d.transcript) ? d.transcript as { role?: string; refused?: boolean }[] : [];
    return `${t.filter((x) => x.role === "user" && !x.refused).length} answers · ${String(d.level ?? "normal")}`;
  }
  const wp = Array.isArray(d.weak_points) ? d.weak_points.length : 0;
  return `${wp} weak points`;
}

export default function HistoryView() {
  const sessions = useSessions();
  const [filter, setFilter] = useState<ToolId | "all">("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  // Open the session named in the address (from the dashboard's "Recent sessions").
  useEffect(() => {
    if (!sessions) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id && sessions.some((s) => s.id === id)) {
      setOpen(id);
      requestAnimationFrame(() => document.getElementById(`s-${id}`)?.scrollIntoView({ block: "start" }));
    }
  }, [sessions]);

  const tools = useMemo(() => (["debate", "research", "score", "analyse"] as ToolId[])
    .filter((t) => t !== "analyse" || sessions?.some((s) => s.tool === "analyse")), [sessions]);

  if (sessions === null) return <div className="card"><p className="hint">Loading…</p></div>;
  if (!sessions.length) {
    return (
      <div className="card empty-card">
        <h3>No saved sessions yet</h3>
        <p>When you finish a debate, a research check or a chair score, click “Save” and it appears here.</p>
        <div className="btn-row tight" style={{ justifyContent: "center" }}><Link href="/practice/debate" className="btn">Start a debate</Link></div>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const shown = sessions.filter((s) => (filter === "all" || s.tool === filter) && (!q || s.title.toLowerCase().includes(q)));

  return (
    <>
      <div className="filters">
        <div className="chips" role="group" aria-label="Filter by tool">
          {(["all", ...tools] as const).map((t) => (
            <button key={t} type="button" className={`chip ${filter === t ? "on" : ""}`} aria-pressed={filter === t} onClick={() => setFilter(t)}>
              {t === "all" ? "All" : TOOL_NAMES[t]}
              <span className="count">{t === "all" ? sessions.length : sessions.filter((s) => s.tool === t).length}</span>
            </button>
          ))}
        </div>
        <label className="search">
          <span className="sr-only">Search sessions</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by country or topic" />
        </label>
      </div>

      {!shown.length && <p className="hint">No sessions match.</p>}
      <div className="history">
        {shown.map((s) => (
          <article key={s.id} id={`s-${s.id}`} className={`card history-item ${open === s.id ? "open" : ""}`}>
            <button type="button" className="history-row" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
              <span className={`tool-tag t-${s.tool}`}>{TOOL_NAMES[s.tool]}</span>
              <span className="history-title">{s.title}</span>
              <span className="history-sum">{summary(s.tool, s.data)}</span>
              <span className="hint history-date">{fmt(s.createdAt)}</span>
              <span className="chev" aria-hidden="true">{open === s.id ? "−" : "+"}</span>
            </button>
            {open === s.id && (
              <div className="history-body">
                <ResultView tool={s.tool} data={s.data} />
                <div className="btn-row tight">
                  <button type="button" className="btn small secondary"
                    onClick={() => { if (confirm("Delete this saved session?")) { deleteSession(s.id); setOpen(null); } }}>
                    Delete
                  </button>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
