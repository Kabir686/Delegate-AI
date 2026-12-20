import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import ChairTool from "@/components/ChairTool";

export const metadata: Metadata = { title: "Chair Score" };

export default function ChairPage() {
  return (
    <>
      <PageHeader title="Chair Score"
        sub="Paste the speech and answers you gave in a session. The Chair scores you with the conference rubric, gives evidence for every score and one thing to work on. Save it to track your progress." />
      <ChairTool />
    </>
  );
}
