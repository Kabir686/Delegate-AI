import Link from "next/link";
import { NavAuth } from "@/components/Auth";
import CookieBanner from "@/components/CookieBanner";
import { DemoBanner } from "@/components/DemoNotice";
import { clerkEnabled, config } from "@/lib/config";
import { AGENT_VERSION } from "@/lib/prompts";

const AGENTS = [
  { href: "/practice/debate", title: "Opposing Delegate", text: "Plays another country, finds the weak points in your speech and questions you on them one at a time. Then a coach debriefs you.", never: "Never writes your speech." },
  { href: "/practice/research", title: "Research Checker", text: "Flags claims in your position paper that have no source, may be out of date or look wrong, and links where to check.", never: "Never rewrites a sentence." },
  { href: "/practice/chair", title: "Chair", text: "Scores your speech and answers with the conference rubric, with evidence for every score and one thing to work on.", never: "Never gives you the answers." },
];

const STEPS = [
  ["Practise", "Debate an AI opponent, check your position paper or get a chair score."],
  ["Save", "Keep the results you want. They stay in your browser, nowhere else."],
  ["Improve", "Your dashboard shows how your chair scores change before the conference."],
];

export default function Home() {
  return (
    <div className="landing">
      <div className="rgb-bar" aria-hidden="true" />
      <nav className="top" aria-label="Main">
        <div className="inner">
          <Link href="/" className="brand"><span className="logo" aria-hidden="true">D</span>Delegate AI</Link>
          <div className="links">
            <a href="#agents">Agents</a>
            <a href="#how">How it works</a>
            <a href="#rule">The golden rule</a>
          </div>
          <div className="nav-right">
            {clerkEnabled && <NavAuth />}
            <Link href="/dashboard" className="btn small">Open the app</Link>
          </div>
        </div>
      </nav>

      <main>
        {config.demo && <div className="container" style={{ padding: "1rem 1.5rem 0" }}><DemoBanner /></div>}
        <section className="hero" id="home">
          <h1>The AI argues.<br />The student thinks.</h1>
          <p>Sharpen your Model UN skills with three focused agents that challenge, question and score you — and never write for you.</p>
          <div className="btn-row" style={{ justifyContent: "center", marginTop: 0 }}>
            <Link href="/practice/debate" className="cta">Start a practice debate</Link>
            <Link href="/dashboard" className="cta ghost">See the dashboard</Link>
          </div>
        </section>

        <section id="agents">
          <div className="container">
            <h2>Three agents, one job: make you sharper</h2>
            <p className="section-sub">Real conference practice without the AI doing the work for you.</p>
            <div className="grid">
              {AGENTS.map((a) => (
                <Link key={a.href} href={a.href} className="card agent-card">
                  <h3>{a.title}</h3>
                  <p>{a.text}</p>
                  <p className="never">{a.never}</p>
                  <span className="go">Try it →</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="alt">
          <div className="container">
            <h2>How it works</h2>
            <p className="section-sub">Free to use. No account needed.</p>
            <ol className="steps">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="card"><span className="step-n">{i + 1}</span><h3>{title}</h3><p>{text}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section id="rule">
          <div className="container narrow prose">
            <h2>The golden rule</h2>
            <p className="section-sub">The AI argues, questions and scores. The student thinks and writes.</p>
            <p>Every agent follows it. If you ask the AI to write your answer, it refuses before the request reaches the model, and you answer the question yourself. If the AI ever tries to hand you wording — “you could say…”, a sample answer, a long quoted passage — that reply is regenerated, and blocked if it breaks the rule again.</p>
            <p>Delegate AI is a sparring partner, not a ghostwriter. It is not a replacement for research or for writing your own positions: it makes you better at both.</p>
            <div className="btn-row" style={{ justifyContent: "center" }}><Link href="/dashboard" className="btn">Open the app</Link></div>
          </div>
        </section>
      </main>

      <footer>
        <p>Delegate AI · The AI argues. The student thinks.</p>
        <p>Only essential cookies (for sign-in) and local storage (for saved sessions) are used. No tracking or ads.</p>
        <p>Text you submit is sent to an AI provider to generate feedback. Do not paste personal information. · v{AGENT_VERSION}</p>
      </footer>
      <CookieBanner />
    </div>
  );
}
