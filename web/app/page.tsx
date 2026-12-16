import { AccountCard, NavAuth, SignInNotice } from "@/components/Auth";
import CookieBanner from "@/components/CookieBanner";
import { Dashboard, DataSettings } from "@/components/Dashboard";
import Tools from "@/components/Tools";
import { clerkEnabled, config } from "@/lib/config";
import { AGENT_VERSION } from "@/lib/prompts";

const FEATURES = [
  ["Find weak points fast", "Paste a speech and instantly see the three places an experienced delegate would attack."],
  ["Check every claim", "The Research Checker flags statistics, treaties and statements that need a source or may be outdated."],
  ["Get a chair score", "Receive a clear rubric score with evidence and concrete things to work on before the conference."],
  ["Stay in control", "The golden rule is enforced: the AI never writes your speech, answers or clauses."],
  ["Save your sessions", "Save results in your browser so you can review past analyses and track improvement."],
  ["Built for students", "Simple tools designed for real conference preparation, not generic chatbot conversation."],
];

export default function Home() {
  const signInRequired = clerkEnabled && config.requireSignIn;
  return (
    <>
      <div className="rgb-bar" aria-hidden="true" />
      <nav className="top" aria-label="Main">
        <div className="inner">
          <a href="#home" className="brand">Delegate AI</a>
          <div className="links">
            <a href="#tools">Tools</a>
            <a href="#about">About</a>
            <a href="#dashboard">Dashboard</a>
            <a href="#settings">Settings</a>
          </div>
          {clerkEnabled && <div className="auth-slot"><NavAuth /></div>}
        </div>
      </nav>

      <main>
        <section className="hero" id="home">
          <h1>The AI argues.<br />The student thinks.</h1>
          <p>Sharpen your Model UN skills with three focused agents that challenge, question and score — never write for you.</p>
          <a href="#tools" className="cta">Start practising</a>
        </section>

        <section id="features">
          <div className="container">
            <h2>Why delegates use it</h2>
            <p className="section-sub">Real practice without the AI doing the work for you.</p>
            <div className="grid">
              {FEATURES.map(([title, text]) => (
                <div className="card" key={title}><h3>{title}</h3><p>{text}</p></div>
              ))}
            </div>
          </div>
        </section>

        <section id="tools" className="alt">
          <div className="container">
            <h2>Practice tools</h2>
            <p className="section-sub">Choose an agent and get immediate feedback.</p>
            {signInRequired && <SignInNotice />}
            <Tools />
          </div>
        </section>

        <section id="about">
          <div className="container">
            <h2>About us</h2>
            <p className="section-sub">Built for Model UN students who want to get sharper, not lazier.</p>
            <div className="narrow prose">
              <p>Delegate AI was created so delegates can practise under pressure without an AI writing their speeches for them.</p>
              <p>Every agent follows one golden rule: the AI argues, questions and scores — the student thinks and writes. Guardrails stop the AI from handing over sample wording, and any feedback that tries is blocked.</p>
              <p>The three tools cover the core of conference preparation: attacking weak points, checking research and receiving a structured chair score. Results can be saved in your browser so you can review what improved between conferences.</p>
              <p>This is a student-focused project. It is not a replacement for research or for writing your own positions — it is a sparring partner that makes you better at both.</p>
            </div>
          </div>
        </section>

        <section id="dashboard" className="alt">
          <div className="container">
            <h2>Your dashboard</h2>
            <p className="section-sub">Saved sessions (stored only in this browser).</p>
            <Dashboard />
          </div>
        </section>

        <section id="settings">
          <div className="container">
            <h2>Account &amp; settings</h2>
            <p className="section-sub">Manage your account and data.</p>
            <div className="narrow" style={{ maxWidth: 640 }}>
              <div className="card" style={{ marginBottom: "1rem" }}>
                <h3>Account</h3>
                {clerkEnabled
                  ? <AccountCard required={signInRequired} />
                  : <p>Accounts are not available on this site yet. Every tool works without one.</p>}
              </div>
              <div className="card">
                <h3>Data</h3>
                <p>Saved sessions stay in this browser’s local storage. They are not uploaded and do not follow you to another device.</p>
                <DataSettings />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <p>Delegate AI · The AI argues. The student thinks.</p>
        <p>Only essential cookies (for sign-in) and local storage (for saved sessions) are used. No tracking or ads.</p>
        <p>Text you submit is sent to an AI provider to generate feedback. Do not paste personal information. · v{AGENT_VERSION}</p>
      </footer>

      <CookieBanner />
    </>
  );
}
