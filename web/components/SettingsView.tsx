"use client";

import { useEffect, useId, useRef, useState } from "react";
import { EMPTY_PROFILE, loadProfile, saveProfile, type Profile } from "@/lib/profile";
import { clearSessions, importSessions, loadSessions } from "@/lib/sessions";
import { useSessions } from "./useSessions";

const PROFILE_FIELDS: { key: keyof Profile; label: string; placeholder: string }[] = [
  { key: "country", label: "Your country", placeholder: "Egypt" },
  { key: "committee", label: "Committee", placeholder: "Security Council" },
  { key: "topic", label: "Topic", placeholder: "The Grand Ethiopian Renaissance Dam" },
  { key: "opponent", label: "Usual opponent", placeholder: "Ethiopia" },
  { key: "others", label: "Other countries in the room", placeholder: "Ethiopia, Sudan, United States" },
];

export function ProfileForm() {
  const uid = useId();
  const [p, setP] = useState<Profile>(EMPTY_PROFILE);
  const [msg, setMsg] = useState("");
  useEffect(() => setP(loadProfile()), []);
  return (
    <form onSubmit={(e) => { e.preventDefault(); setMsg(saveProfile(p) ? "Saved. The tools will start with these details." : "Your browser blocked saving."); }}>
      <div className="form-grid">
        {PROFILE_FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={`${uid}-${f.key}`}>{f.label}</label>
            <input id={`${uid}-${f.key}`} value={p[f.key]} maxLength={300} placeholder={f.placeholder} autoComplete="off"
              onChange={(e) => { setP({ ...p, [f.key]: e.target.value }); setMsg(""); }} />
          </div>
        ))}
      </div>
      <div className="btn-row tight">
        <button type="submit" className="btn">Save profile</button>
        <span className="hint" role="status">{msg}</span>
      </div>
    </form>
  );
}

export function DataSettings() {
  const sessions = useSessions();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");

  function exportData() {
    const blob = new Blob([JSON.stringify(loadSessions(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `delegate-ai-sessions-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFile(file: File) {
    try {
      if (file.size > 5_000_000) throw new Error("too big");
      const added = importSessions(JSON.parse(await file.text()));
      setMsg(added ? `Imported ${added} session${added === 1 ? "" : "s"}.` : "No new sessions found in that file.");
    } catch {
      setMsg("That file could not be read. Choose a file exported from Delegate AI.");
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <>
      <p>{sessions ? `${sessions.length} saved session${sessions.length === 1 ? "" : "s"}` : "…"} in this browser. They are not uploaded and do not follow you to another device: export them to keep a copy or move them.</p>
      <div className="btn-row tight">
        <button type="button" className="btn" onClick={exportData} disabled={!sessions?.length}>Export</button>
        <button type="button" className="btn secondary" onClick={() => fileRef.current?.click()}>Import…</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); }} />
        <button type="button" className="btn danger" disabled={!sessions?.length}
          onClick={() => { if (confirm("Delete all saved sessions from this browser? Export first if you want a copy.")) { clearSessions(); setMsg("All sessions deleted."); } }}>
          Delete all
        </button>
      </div>
      {msg && <p className="hint" role="status" style={{ marginTop: "0.5rem" }}>{msg}</p>}
    </>
  );
}
