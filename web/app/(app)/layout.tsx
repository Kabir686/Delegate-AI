import Link from "next/link";
import type { ReactNode } from "react";
import AppNav from "@/components/AppNav";
import { NavAuth, SignInNotice } from "@/components/Auth";
import CookieBanner from "@/components/CookieBanner";
import { DemoBanner } from "@/components/DemoNotice";
import { clerkEnabled, config } from "@/lib/config";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app">
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="Delegate AI home"><span className="logo" aria-hidden="true">D</span><span className="brand-name">Delegate AI</span></Link>
        <AppNav />
        <p className="side-foot">The AI argues.<br />The student thinks.</p>
      </aside>
      <div className="main">
        {clerkEnabled && (
          <header className="topbar">
            <div className="topbar-right"><NavAuth /></div>
          </header>
        )}
        <main className="content">
          {config.demo && <DemoBanner />}
          {clerkEnabled && config.requireSignIn && <SignInNotice />}
          {children}
        </main>
      </div>
      <CookieBanner />
    </div>
  );
}
