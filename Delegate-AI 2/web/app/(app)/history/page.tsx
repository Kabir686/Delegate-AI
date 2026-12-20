import type { Metadata } from "next";
import HistoryView from "@/components/HistoryView";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "History" };

export default function HistoryPage() {
  return (
    <>
      <PageHeader title="History" sub="Every session you saved, newest first." />
      <HistoryView />
    </>
  );
}
