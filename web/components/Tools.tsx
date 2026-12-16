"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { SAMPLE } from "@/lib/samples";
import { saveSession, type ToolId } from "@/lib/sessions";
import { ResultView, TOOL_NAMES } from "./Results";

type Field = { key: string; label: string; required?: boolean; long?: boolean; placeholder: string; hint?: string; sample: string };

const FIELDS: Record<ToolId, Field[]> = {
  analyse: [
    { key: "country", label: "Your country", required: true, placeholder: "Egypt", sample: SAMPLE.country },
    { key: "opponent", label: "Opponent", required: true, placeholder: "Ethiopia", sample: SAMPLE.opponent },
    { key: "committee", label: "Committee", required: true, placeholder: "Security Council", sample: SAMPLE.committee },
    { key: "topic", label: "Topic", required: true, placeholder: "The Grand Ethiopian Renaissance Dam", sample: SAMPLE.topic },
    { key: "speech", label: "Speech", required: true, long: true, placeholder: "Paste your opening speech here…", sample: SAMPLE.speech },
  ],
  research: [
    { key: "country", label: "Your country", required: true, placeholder: "Egypt", sample: SAMPLE.country },
    { key: "committee", label: "Committee", required: true, placeholder: "Security Council", sample: SAMPLE.committee },
    { key: "topic", label: "Topic", required: true, placeholder: "The Grand Ethiopian Renaissance Dam", sample: SAMPLE.topic },
    { key: "paper", label: "Position paper", required: true, long: true, placeholder: "Paste your position paper here…", sample: SAMPLE.paper },
  ],
  score: [
    { key: "country", label: "Your country", required: true, placeholder: "Egypt", sample: SAMPLE.country },
    { key: "committee", label: "Committee", required: true, placeholder: "Security Council", sample: SAMPLE.committee },
    { key: "topic", label: "Topic", required: true, placeholder: "The Grand Ethiopian Renaissance Dam", sample: SAMPLE.topic },
    { key: "other_countries", label: "Other countries", placeholder: "Ethiopia, Sudan, United States", sample: SAMPLE.others },
    { key: "speech", label: "Opening speech", required: true, long: true, placeholder: "Paste the opening speech you gave…", sample: SAMPLE.speech },
    { key: "answers", label: "Answers during the session", long: true, placeholder: "Paste the answers you gave to points of information or in caucus. One per line.", hint: "Optional. Each line is scored as a separate answer.", sample: SAMPLE.answers },
  ],
};

const ACTION: Record<ToolId, string> = { analyse: "Find weak points", research: "Check claims", score: "Score session" };
const TABS: ToolId[] = ["analyse", "research", "score"];

type State = { status: "idle" | "loading" | "done" | "error"; data?: unknown; error?: string; saved?: boolean; title?: string };

async function callApi(tool: ToolId, body: Record<string, unknown>) {
  let res: Response;
  try {
    res = await fetch(`/api/${tool}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    throw new Error((err as Error).name === "TimeoutError"
      ? "The request took too long. Try a shorter text or try again."
      : "Could not reach the server. Check your internet connection.");
  }
  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  try { data = JSON.parse(text); } catch { /* e.g. a hosting error page */ }
  if (!res.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : "";
    throw new Error(detail || (res.status === 504 ? "The server timed out. Please try again." : `The server returned an error (${res.status}).`));
  }
  if (!data) throw new Error("The server sent an unexpected reply.");
  return data;
}

function Panel({ tool }: { tool: ToolId }) {
  const uid = useId();
  const fields = FIELDS[tool];
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.key, ""])));
  const [state, setState] = useState<State>({ status: "idle" });

  const set = (key: string, v: string) => setValues((old) => ({ ...old, [key]: v }));
  const fillSample = () => setValues(Object.fromEntries(fields.map((f) => [f.key, f.sample])));

  async function run() {
    const v = Object.fromEntries(Object.entries(values).map(([k, s]) => [k, s.trim()]));
    const missing = fields.filter((f) => f.required && !v[f.key]).map((f) => f.label);
    if (missing.length) return setState({ status: "error", error: `Please fill in: ${missing.join(", ")}.` });

    const body: Record<string, unknown> = { ...v };
    if (tool === "score") body.answers = v.answers.split("\n").map((a) => a.trim()).filter(Boolean).slice(0, 30);
    const title = tool === "analyse" ? `${v.country} vs ${v.opponent}`
      : tool === "research" ? `${v.country} · ${v.topic}` : `${v.country} · ${v.committee}`;

    setState({ status: "loading" });
    try {
      const data = await callApi(tool, body);
      setState({ status: "done", data, title });
    } catch (err) {
      setState({ status: "error", error: (err as Error).message });
    }
  }

  function save() {
    if (state.status === "done" && saveSession(tool, state.title ?? TOOL_NAMES[tool], state.data)) {
      setState((s) => ({ ...s, saved: true }));
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); run(); }} noValidate>
      {fields.map((f) => {
        const id = `${uid}-${f.key}`;
        return (
          <div key={f.key}>
            <label htmlFor={id}>{f.label}{!f.required && " (optional)"}</label>
            {f.long ? (
              <textarea id={id} value={values[f.key]} onChange={(e) => set(f.key, e.target.value)}
                placeholder={f.placeholder} maxLength={20000} required={f.required} />
            ) : (
              <input id={id} value={values[f.key]} onChange={(e) => set(f.key, e.target.value)}
                placeholder={f.placeholder} maxLength={300} required={f.required} autoComplete="off" />
            )}
            {f.hint && <p className="hint">{f.hint}</p>}
          </div>
        );
      })}
      <div className="btn-row">
        <button type="submit" className="btn" disabled={state.status === "loading"}>{ACTION[tool]}</button>
        <button type="button" className="btn secondary" onClick={fillSample} disabled={state.status === "loading"}>Try the sample</button>
      </div>

      <div aria-live="polite">
        {state.status === "loading" && (
          <div className="result"><p><span className="spinner" aria-hidden="true" />Working on it… this can take up to a minute.</p></div>
        )}
        {state.status === "error" && <div className="result error" role="alert">Error: {state.error}</div>}
        {state.status === "done" && (
          <div className="result">
            <h3>{TOOL_NAMES[tool]} result</h3>
            <ResultView tool={tool} data={state.data} />
            <button type="button" className="btn" style={{ marginTop: "1rem" }} onClick={save} disabled={state.saved}>
              {state.saved ? "Saved ✓" : "Save this result"}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

export default function Tools() {
  const [active, setActive] = useState<ToolId>("analyse");
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKey(e: KeyboardEvent, i: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = TABS[(i + step + TABS.length) % TABS.length];
    setActive(next);
    refs.current[next]?.focus();
  }

  return (
    <>
      <div className="tabs" role="tablist" aria-label="Practice tools">
        {TABS.map((t, i) => (
          <button key={t} type="button" role="tab" className="tab" id={`tab-${t}`} aria-controls={`panel-${t}`}
            aria-selected={active === t} tabIndex={active === t ? 0 : -1}
            ref={(el) => { refs.current[t] = el; }}
            onClick={() => setActive(t)} onKeyDown={(e) => onKey(e, i)}>
            {TOOL_NAMES[t]}
          </button>
        ))}
      </div>
      {/* Panels stay mounted so switching tabs keeps what the student typed. */}
      {TABS.map((t) => (
        <div key={t} id={`panel-${t}`} role="tabpanel" aria-labelledby={`tab-${t}`} className="panel" hidden={active !== t}>
          <Panel tool={t} />
        </div>
      ))}
    </>
  );
}
