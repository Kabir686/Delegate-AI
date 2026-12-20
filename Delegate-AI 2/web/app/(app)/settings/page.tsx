import type { Metadata } from "next";
import { AccountCard } from "@/components/Auth";
import PageHeader from "@/components/PageHeader";
import { DataSettings, ProfileForm } from "@/components/SettingsView";
import { clerkEnabled, config } from "@/lib/config";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="stack">
        <section className="card">
          <h3>Delegate profile</h3>
          <p className="hint" style={{ marginBottom: "0.5rem" }}>Saved in this browser. Every tool starts with these details filled in.</p>
          <ProfileForm />
        </section>
        <section className="card">
          <h3>Account</h3>
          {clerkEnabled
            ? <AccountCard required={config.requireSignIn} />
            : <p>Accounts are not available on this site yet. Every tool works without one.</p>}
        </section>
        <section className="card">
          <h3>Your data</h3>
          <DataSettings />
        </section>
        <section className="card">
          <h3>Privacy</h3>
          <p>Text you submit is sent to an AI provider to generate feedback, and Wikipedia is searched for the Research Checker. Nothing else leaves your browser. Do not paste personal information. Only essential cookies (for sign-in) are used.</p>
        </section>
      </div>
    </>
  );
}
