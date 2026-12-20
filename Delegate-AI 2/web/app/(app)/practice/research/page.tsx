import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import ResearchTool from "@/components/ResearchTool";

export const metadata: Metadata = { title: "Research Checker" };

export default function ResearchPage() {
  return (
    <>
      <PageHeader title="Research Checker"
        sub="Finds every factual claim in your position paper and flags the ones with no source, out-of-date data or doubtful accuracy, with places to start checking. It never rewrites a sentence." />
      <ResearchTool />
    </>
  );
}
