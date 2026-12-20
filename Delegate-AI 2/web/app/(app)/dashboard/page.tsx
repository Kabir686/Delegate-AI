import type { Metadata } from "next";
import DashboardView from "@/components/DashboardView";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" sub="Your practice at a glance. Everything here is stored in this browser only." />
      <DashboardView />
    </>
  );
}
