"use client";

import { useEffect, useState } from "react";
import { clearSessions, deleteSession, loadSessions, onSessionsChange, type Saved } from "@/lib/sessions";
import { ResultView, TOOL_NAMES } from "./Results";

export function Dashboard() {
  const [sessions, setSessions] = useState<Saved[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setSessions(loadSessions());
    refresh();
    return onSessionsChange(refresh);
  }, []);

  if (sessions === null) return null; // not loaded in the browser yet
  if (!sessions.length) return <p className="empty">No saved sessions yet. Run a tool and click “Save this result”.</p>;

  return (
    <div className="narrow">
      {sessions.map((s) => (
        <div className="saved-item" key={s.id}>
          <strong>{TOOL_NAMES[s.tool] ?? s.tool}</strong> · {s.title}
          <div className="meta">{s.date}</div>
          <div className="btn-row tight">
            <button type="button" className="btn small" aria-expanded={open === s.id}
              onClick={() => setOpen(open === s.id ? null : s.id)}>
              {open === s.id ? "Hide" : "View"}
            </button>
            <button type="button" className="btn small secondary"
              onClick={() => confirm("Delete this saved session?") && deleteSession(s.id)}>
              Delete
            </button>
          </div>
          {open === s.id && <div className="detail"><ResultView tool={s.tool} data={s.data} /></div>}
        </div>
      ))}
    </div>
  );
}

export function DataSettings() {
  function exportData() {
    const blob = new Blob([JSON.stringify(loadSessions(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "delegate-ai-sessions.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="btn-row tight">
      <button type="button" className="btn" onClick={exportData}>Export saved data</button>
      <button type="button" className="btn secondary"
        onClick={() => confirm("Clear all saved sessions?") && clearSessions()}>
        Clear all saved sessions
      </button>
    </div>
  );
}
