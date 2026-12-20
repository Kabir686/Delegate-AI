"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { callApi } from "@/lib/client";
import { SAMPLE } from "@/lib/samples";
import { saveSession } from "@/lib/sessions";
import { DemoResultNotice } from "./DemoNotice";
import { Analyse } from "./Results";
import { CONTEXT_FIELDS, FormField, useFormValues, type Field } from "./ToolForm";

const MAX_QUESTIONS = 6;
const LEVELS = [
  { id: "easy", label: "Easy", hint: "Patient, simple questions" },
  { id: "normal", label: "Normal", hint: "Firm but fair" },
  { id: "hard", label: "Hard", hint: "Relentless, demands sources" },
] as const;
type Level = (typeof LEVELS)[number]["id"];

const FIELDS: Field[] = [
  CONTEXT_FIELDS.country, CONTEXT_FIELDS.opponent, CONTEXT_FIELDS.committee, CONTEXT_FIELDS.topic,
  { key: "speech", label: "Your opening speech", required: true, long: true, placeholder: "Paste your opening speech here…", sample: SAMPLE.speech },
];

type WeakPoint = { quote: string; problem: string; attack: string };
type Line = { role: "user" | "assistant" | "coach"; content: string; refused?: boolean };
type Stage = "setup" | "analysing" | "debate" | "debriefing" | "done";

export default function DebateRoom() {
  const uid = useId();
  const { values, set, fillSample, missing } = useFormValues(FIELDS);
  const [level, setLevel] = useState<Level>("normal");
  const [stage, setStage] = useState<Stage>("setup");
  const [error, setError] = useState("");
  const [points, setPoints] = useState<WeakPoint[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [answer, setAnswer] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [debrief, setDebrief] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const ctx = { country: values.country?.trim(), opponent: values.opponent?.trim(), committee: values.committee?.trim(), topic: values.topic?.trim() };
  const transcript = (ls: Line[]) => ls.filter((l) => l.role !== "coach" && !l.refused).map(({ role, content }) => ({ role, content }));
  const questionsAsked = lines.filter((l) => l.role === "assistant").length;
  const answered = transcript(lines).filter((l) => l.role === "user").length;
  const roundsDone = answered >= MAX_QUESTIONS;

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }); }, [lines, waiting]);

  async function start() {
    const gaps = missing();
    if (gaps.length) return setError(`Please fill in: ${gaps.join(", ")}.`);
    setError(""); setStage("analysing"); setLines([]); setDebrief(""); setSavedId(null);
    try {
      const { weak_points, demo: isDemo } = await callApi<{ weak_points: WeakPoint[]; demo?: boolean }>("/api/analyse", { ...ctx, speech: values.speech.trim() });
      setDemo(Boolean(isDemo));
      if (!weak_points?.length) throw new Error("No weak points were found. Try a longer speech.");
      setPoints(weak_points);
      const first = await callApi<{ reply: string }>("/api/debate", { ...ctx, level, weak_points, transcript: [] });
      setLines([{ role: "assistant", content: first.reply }]);
      setStage("debate");
    } catch (err) {
      setError((err as Error).message); setStage("setup");
    }
  }

  async function send() {
    const text = answer.trim();
    if (!text || waiting) return;
    const next: Line[] = [...lines, { role: "user", content: text }];
    setLines(next); setAnswer(""); setWaiting(true); setError("");
    try {
      if (transcript(next).filter((l) => l.role === "user").length >= MAX_QUESTIONS) {
        setWaiting(false);
        return; // all questions answered: the student can now ask for the debrief
      }
      const r = await callApi<{ reply: string; refused: boolean }>("/api/debate", { ...ctx, level, weak_points: points, transcript: transcript(next) });
      setLines(r.refused
        ? [...next.slice(0, -1), { role: "user", content: text, refused: true }, { role: "coach", content: r.reply }]
        : [...next, { role: "assistant", content: r.reply }]);
    } catch (err) {
      setError((err as Error).message);
      setLines(lines); setAnswer(text); // let the student try again
    } finally {
      setWaiting(false);
    }
  }

  async function finish() {
    setStage("debriefing"); setError("");
    try {
      const r = await callApi<{ debrief: string }>("/api/debrief", { ...ctx, level, weak_points: points, transcript: transcript(lines) });
      setDebrief(r.debrief); setStage("done");
    } catch (err) {
      setError((err as Error).message); setStage("debate");
    }
  }

  function save() {
    if (demo) return;
    const id = saveSession("debate", `${ctx.country} vs ${ctx.opponent}`, {
      ctx, level, weak_points: points, transcript: lines.filter((l) => l.role !== "coach"), debrief,
    });
    if (id) setSavedId(id);
  }

  if (stage === "setup" || stage === "analysing") {
    const busy = stage === "analysing";
    return (
      <form className="card form-card" onSubmit={(e) => { e.preventDefault(); start(); }} noValidate>
        {FIELDS.map((f) => (
          <FormField key={f.key} f={f} id={`${uid}-${f.key}`} value={values[f.key] ?? ""} onChange={(v) => set(f.key, v)} />
        ))}
        <fieldset className="levels">
          <legend>Difficulty</legend>
          {LEVELS.map((l) => (
            <label key={l.id} className={`level ${level === l.id ? "on" : ""}`}>
              <input type="radio" name={`${uid}-level`} value={l.id} checked={level === l.id} onChange={() => setLevel(l.id)} />
              <strong>{l.label}</strong><span>{l.hint}</span>
            </label>
          ))}
        </fieldset>
        <div className="btn-row">
          <button type="submit" className="btn" disabled={busy}>{busy ? "Preparing the debate…" : "Start the debate"}</button>
          <button type="button" className="btn secondary" onClick={fillSample} disabled={busy}>Try the sample</button>
        </div>
        {busy && <p className="hint" style={{ marginTop: "1rem" }}><span className="spinner" aria-hidden="true" />The opposing delegate is reading your speech…</p>}
        {error && <p className="error" role="alert" style={{ marginTop: "1rem" }}>Error: {error}</p>}
      </form>
    );
  }

  return (
    <div className="debate">
      <div className="debate-head card">
        <div>
          <strong>{ctx.country}</strong> <span className="vs">vs</span> <strong>{ctx.opponent}</strong>
          <div className="hint">{ctx.committee} · {ctx.topic} · {level}</div>
        </div>
        <div className="progress" aria-label={`${Math.min(answered, MAX_QUESTIONS)} of ${MAX_QUESTIONS} questions answered`}>
          {Array.from({ length: MAX_QUESTIONS }, (_, i) => <span key={i} className={i < answered ? "done" : i < questionsAsked ? "now" : ""} />)}
        </div>
      </div>

      {demo && <DemoResultNotice />}
      <div className="chat-log card" ref={logRef} aria-live="polite">
        {lines.map((l, i) => (
          <div key={i} className={`bubble ${l.role === "user" ? "me" : l.role === "coach" ? "coach" : "them"} ${l.refused ? "refused" : ""}`}>
            <span className="who">{l.role === "user" ? `${ctx.country} (you)` : l.role === "coach" ? "Coach" : ctx.opponent}</span>
            <p className="pre">{l.content}</p>
          </div>
        ))}
        {waiting && <div className="bubble them"><span className="who">{ctx.opponent}</span><p><span className="spinner" aria-hidden="true" />thinking…</p></div>}
      </div>

      {error && <p className="error" role="alert">Error: {error}</p>}

      {stage === "debate" && (
        <div className="card composer">
          {!roundsDone ? (
            <>
              <label htmlFor={`${uid}-answer`} className="sr-only">Your answer</label>
              <textarea id={`${uid}-answer`} value={answer} maxLength={2000} disabled={waiting}
                placeholder="Answer in your own words… (Enter to send, Shift+Enter for a new line)"
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
              <div className="btn-row tight">
                <button type="button" className="btn" onClick={send} disabled={waiting || !answer.trim()}>Send answer</button>
                <button type="button" className="btn secondary" onClick={finish} disabled={waiting || answered === 0}>Finish and get debrief</button>
              </div>
            </>
          ) : (
            <div className="btn-row tight">
              <p>All {MAX_QUESTIONS} questions answered. Well done.</p>
              <button type="button" className="btn" onClick={finish}>Get my debrief</button>
            </div>
          )}
        </div>
      )}

      {stage === "debriefing" && <div className="card"><p><span className="spinner" aria-hidden="true" />Your coach is reviewing the debate…</p></div>}

      {stage === "done" && (
        <div className="card">
          <h3>Coach’s debrief</h3>
          <p className="pre">{debrief}</p>
          <h3 style={{ marginTop: "1.5rem" }}>The weak points {ctx.opponent} targeted</h3>
          <Analyse data={{ weak_points: points }} />
          <div className="btn-row">
            {demo ? null : savedId
              ? <><button type="button" className="btn" disabled>Saved ✓</button><Link href="/history" className="btn secondary">Open history</Link></>
              : <button type="button" className="btn" onClick={save}>Save this debate</button>}
            <button type="button" className="btn secondary" onClick={() => { setStage("setup"); setLines([]); }}>New debate</button>
          </div>
        </div>
      )}
    </div>
  );
}
