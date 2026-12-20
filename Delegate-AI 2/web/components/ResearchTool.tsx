"use client";

import ToolForm, { CONTEXT_FIELDS } from "./ToolForm";
import { SAMPLE } from "@/lib/samples";

export default function ResearchTool() {
  return (
    <ToolForm tool="research" endpoint="/api/research" action="Check claims"
      fields={[CONTEXT_FIELDS.country, CONTEXT_FIELDS.committee, CONTEXT_FIELDS.topic,
        { key: "paper", label: "Position paper", required: true, long: true, placeholder: "Paste your position paper here…", sample: SAMPLE.paper }]}
      makeBody={(v) => v}
      makeTitle={(v) => `${v.country} · ${v.topic}`} />
  );
}
