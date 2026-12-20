import type { Metadata } from "next";
import DebateRoom from "@/components/DebateRoom";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "Debate practice" };

export default function DebatePage() {
  return (
    <>
      <PageHeader title="Debate practice"
        sub="The AI plays another country, reads your speech, then questions you one point at a time. Answer in your own words. A coach debriefs you at the end." />
      <DebateRoom />
    </>
  );
}
