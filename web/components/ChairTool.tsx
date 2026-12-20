"use client";

import ToolForm, { CONTEXT_FIELDS } from "./ToolForm";
import { SAMPLE } from "@/lib/samples";

export default function ChairTool() {
  return (
    <ToolForm tool="score" endpoint="/api/score" action="Score my session"
      fields={[CONTEXT_FIELDS.country, CONTEXT_FIELDS.committee, CONTEXT_FIELDS.topic, CONTEXT_FIELDS.others,
        { key: "speech", label: "Opening speech", required: true, long: true, placeholder: "Paste the opening speech you gave…", sample: SAMPLE.speech },
        { key: "answers", label: "Answers during the session", long: true, placeholder: "Paste the answers you gave to points of information or in caucus. One per line.", hint: "Each line is scored as a separate answer.", sample: SAMPLE.answers }]}
      makeBody={(v) => ({ ...v, answers: (v.answers || "").split("\n").map((a) => a.trim()).filter(Boolean).slice(0, 30) })}
      makeTitle={(v) => `${v.country} · ${v.committee}`} />
  );
}
