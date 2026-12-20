"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { callApi } from "@/lib/client";
import { loadProfile, type Profile } from "@/lib/profile";
import { SAMPLE } from "@/lib/samples";
import { saveSession, type ToolId } from "@/lib/sessions";
import { DemoResultNotice } from "./DemoNotice";
import { ResultView, TOOL_NAMES } from "./Results";

export type Field = {
  key: string; label: string; required?: boolean; long?: boolean;
  placeholder: string; hint?: string; sample: string; profile?: keyof Profile;
};

type State = { status: "idle" | "loading" | "done" | "error"; data?: unknown; error?: string; savedId?: string | null; title?: string };

/** One input or text box, with its label. */
export function FormField({ f, value, onChange, id }: { f: Field; value: string; onChange: (v: string) => void; id: string }) {
  return (
    <div>
      <label htmlFor={id}>{f.label}{!f.required && " (optional)"}</label>
      {f.long ? (
        <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)}
          placeholder={f.placeholder} maxLength={20000} required={f.required} />
      ) : (
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)}
          placeholder={f.placeholder} maxLength={300} required={f.required} autoComplete="off" />
      )}
      {f.hint && <p className="hint">{f.hint}</p>}
    </div>
  );
}

/** Form values that start from the delegate profile (once the browser has loaded it). */
export function useFormValues(fields: Field[]) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.key, ""])));
  useEffect(() => {
    const p = loadProfile();
    setValues((old) => Object.fromEntries(fields.map((f) => [f.key, old[f.key] || (f.profile ? p[f.profile] : "") || ""])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = (key: string, v: string) => setValues((old) => ({ ...old, [key]: v }));
  const fillSample = () => setValues(Object.fromEntries(fields.map((f) => [f.key, f.sample])));
  const missing = () => fields.filter((f) => f.required && !values[f.key]?.trim()).map((f) => f.label);
  return { values, set, fillSample, missing };
}

export const CONTEXT_FIELDS: Record<"country" | "opponent" | "committee" | "topic" | "others", Field> = {
  country: { key: "country", label: "Your country", required: true, placeholder: "Egypt", sample: SAMPLE.country, profile: "country" },
  opponent: { key: "opponent", label: "Opponent (the country the AI plays)", required: true, placeholder: "Ethiopia", sample: SAMPLE.opponent, profile: "opponent" },
  committee: { key: "committee", label: "Committee", required: true, placeholder: "Security Council", sample: SAMPLE.committee, profile: "committee" },
  topic: { key: "topic", label: "Topic", required: true, placeholder: "The Grand Ethiopian Renaissance Dam", sample: SAMPLE.topic, profile: "topic" },
  others: { key: "other_countries", label: "Other countries in the room", placeholder: "Ethiopia, Sudan, United States", sample: SAMPLE.others, profile: "others" },
};

type Props = {
  tool: Exclude<ToolId, "debate" | "analyse">;
  endpoint: string;
  fields: Field[];
  action: string;
  makeBody: (v: Record<string, string>) => Record<string, unknown>;
  makeTitle: (v: Record<string, string>) => string;
};

export default function ToolForm({ tool, endpoint, fields, action, makeBody, makeTitle }: Props) {
  const uid = useId();
  const { values, set, fillSample, missing } = useFormValues(fields);
  const [state, setState] = useState<State>({ status: "idle" });

  async function run() {
    const gaps = missing();
    if (gaps.length) return setState({ status: "error", error: `Please fill in: ${gaps.join(", ")}.` });
    const v = Object.fromEntries(Object.entries(values).map(([k, s]) => [k, s.trim()]));
    setState({ status: "loading" });
    try {
      const data = await callApi(endpoint, makeBody(v));
      setState({ status: "done", data, title: makeTitle(v) });
    } catch (err) {
      setState({ status: "error", error: (err as Error).message });
    }
  }

  const isDemo = Boolean((state.data as { demo?: boolean } | undefined)?.demo);

  function save() {
    if (state.status !== "done" || isDemo) return;
    const id = saveSession(tool, state.title ?? TOOL_NAMES[tool], state.data);
    if (id) setState((s) => ({ ...s, savedId: id }));
  }

  return (
    <form className="card form-card" onSubmit={(e) => { e.preventDefault(); run(); }} noValidate>
      {fields.map((f) => (
        <FormField key={f.key} f={f} id={`${uid}-${f.key}`} value={values[f.key] ?? ""} onChange={(v) => set(f.key, v)} />
      ))}
      <div className="btn-row">
        <button type="submit" className="btn" disabled={state.status === "loading"}>{action}</button>
        <button type="button" className="btn secondary" onClick={fillSample} disabled={state.status === "loading"}>Try the sample</button>
      </div>

      <div aria-live="polite">
        {state.status === "loading" && (
          <div className="result"><p><span className="spinner" aria-hidden="true" />Working on it… this can take up to a minute.</p></div>
        )}
        {state.status === "error" && <div className="result error" role="alert">Error: {state.error}</div>}
        {state.status === "done" && (
          <div className="result">
            <h3>Result</h3>
            {isDemo && <DemoResultNotice />}
            <ResultView tool={tool} data={state.data} />
            {!isDemo && <div className="btn-row">
              {state.savedId
                ? <><button type="button" className="btn" disabled>Saved ✓</button><Link className="btn secondary" href="/dashboard">See your progress</Link></>
                : <button type="button" className="btn" onClick={save}>Save this result</button>}
            </div>}
          </div>
        )}
      </div>
    </form>
  );
}
