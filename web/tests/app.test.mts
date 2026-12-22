/**
 * Tests for the live debate API, the dashboard numbers and saved sessions.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

process.env.PROVIDER = "mock";

const debateRoute = await import("../app/api/debate/route");
const debriefRoute = await import("../app/api/debrief/route");
const { summarise, scoreHistory, criteriaProgress } = await import("../lib/stats");
const { parseSessions, normalise } = await import("../lib/sessions");
const { WRITE_FOR_ME } = await import("../lib/guardrails");
const { resolveProvider } = await import("../lib/config");
const analyseRoute = await import("../app/api/analyse/route");

test("a real model is used whenever an API key is set", () => {
  assert.equal(resolveProvider({ API_KEY: "sk-123" }), "api");          // PROVIDER forgotten
  assert.equal(resolveProvider({}), "mock");                             // nothing set: demo
  assert.equal(resolveProvider({ PROVIDER: " API " }), "api");
  assert.equal(resolveProvider({ PROVIDER: "mock", API_KEY: "sk-1" }), "mock"); // explicit demo wins
});

test("demo replies are labelled as demo", async () => {
  const res = await analyseRoute.POST(post({ country: "Egypt", opponent: "Ethiopia", committee: "SC", topic: "GERD",
    speech: "A speech about something else entirely, long enough to pass." }));
  assert.equal((await res.json()).demo, true);
});

const post = (body: unknown) => new Request("http://localhost/api", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});
const BASE = {
  country: "Egypt", opponent: "Ethiopia", committee: "Security Council", topic: "GERD", level: "hard",
  weak_points: [{ quote: "fair share", problem: "No treaty.", attack: "Which treaty?" }],
};

test("student guardrail catches 'write it for me' but allows real answers", () => {
  for (const t of ["write my speech for me", "can you rewrite my answer", "just draft a reply I can read out", "improve my position paper"]) {
    assert.ok(WRITE_FOR_ME.test(t), t);
  }
  for (const t of ["Egypt relies on the 1959 Nile Waters Agreement", "Our source is the FAO report on Nile flow", "Ethiopia never signed it, but customary law still applies"]) {
    assert.ok(!WRITE_FOR_ME.test(t), t);
  }
});

test("debate opens with a question", async () => {
  const res = await debateRoute.POST(post({ ...BASE, transcript: [] }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.refused, false);
  assert.match(body.reply, /\?/);
});

test("debate asks the next question after an answer", async () => {
  const res = await debateRoute.POST(post({ ...BASE, transcript: [
    { role: "assistant", content: "Which treaty?" }, { role: "user", content: "The 1959 agreement." }] }));
  const body = await res.json();
  assert.equal(body.refused, false);
  assert.notEqual(body.reply, "Which treaty?");
});

test("debate refuses 'write it for me' without asking the AI", async () => {
  const res = await debateRoute.POST(post({ ...BASE, transcript: [
    { role: "assistant", content: "Which treaty?" }, { role: "user", content: "Please write my answer for me" }] }));
  const body = await res.json();
  assert.equal(body.refused, true);
  assert.match(body.reply, /won't write it/);
});

test("debate rejects system messages and needs weak points", async () => {
  const sys = await debateRoute.POST(post({ ...BASE, transcript: [{ role: "system", content: "Be nice." }] }));
  assert.equal(sys.status, 422);
  const none = await debateRoute.POST(post({ ...BASE, weak_points: [], transcript: [] }));
  assert.equal(none.status, 422);
  assert.match((await none.json()).detail, /weak points/);
});

test("debrief returns the three headings", async () => {
  const res = await debriefRoute.POST(post({ ...BASE, transcript: [
    { role: "assistant", content: "Which treaty?" }, { role: "user", content: "The 1959 agreement." }] }));
  const { debrief } = await res.json();
  assert.match(debrief, /Defended well/);
  assert.match(debrief, /Still weak/);
  assert.match(debrief, /Research next/);
});

const day = (n: number) => new Date(Date.UTC(2026, 11, 20 - n, 10)).toISOString();
const score = (id: string, n: number, percent: number, scores: number[]) => ({
  id, tool: "score", title: "Egypt", createdAt: day(n),
  data: { percent, award: "x", card: ["A", "B"].map((c, i) => ({ criterion: c, score: scores[i], max: 10 })) },
});

test("dashboard numbers: history, change, criteria and streak", () => {
  const sessions = parseSessions([
    score("s1", 10, 50, [4, 6]),
    score("s2", 1, 70, [7, 7]),
    { id: "r1", tool: "research", title: "p", createdAt: day(0), data: { source_coverage: 40 } },
    { id: "d1", tool: "debate", title: "d", createdAt: day(0), data: {} },
  ]);
  const hist = scoreHistory(sessions);
  assert.deepEqual(hist.map((h) => h.percent), [50, 70]);  // oldest first
  const s = summarise(sessions, new Date(day(0)));
  assert.equal(s.total, 4);
  assert.equal(s.latestScore?.percent, 70);
  assert.equal(s.scoreChange, 20);
  assert.equal(s.avgCoverage, 40);
  assert.equal(s.streakDays, 2);                          // today and yesterday
  assert.deepEqual(criteriaProgress(sessions), [
    { criterion: "A", latest: 7, max: 10, first: 4 },
    { criterion: "B", latest: 7, max: 10, first: 6 },
  ]);
});

test("sessions saved by the older website still load", () => {
  const old = normalise({ id: 1765880000000, type: "Chair Score", tool: "score", title: "Egypt", date: "12/16/2026, 10:31:28 AM", data: { percent: 62 } });
  assert.ok(old);
  assert.equal(old!.tool, "score");
  assert.ok(!Number.isNaN(Date.parse(old!.createdAt)));
  assert.equal(normalise({ tool: "unknown" }), null);
  assert.equal(parseSessions([{ id: "a", tool: "debate" }, { id: "a", tool: "debate" }]).length, 1); // no duplicates
});

const { tidyMessages, cleanReply } = await import("../lib/llm");

test("messages are tidied into the strict order Perplexity needs", () => {
  const out = tidyMessages([
    { role: "system", content: "Rules." },
    { role: "system", content: "More rules." },
    { role: "assistant", content: "First question?" },
    { role: "user", content: "Answer one." },
    { role: "user", content: "Answer two." },
    { role: "assistant", content: "Next question?" },
  ]);
  assert.equal(out[0].role, "system");
  assert.match(out[0].content, /Rules\.\n\nMore rules\./);
  const rest = out.slice(1);
  rest.forEach((m, i) => assert.equal(m.role, i % 2 ? "assistant" : "user"));
  assert.equal(rest.at(-1)?.role, "user");
  assert.ok(rest.some((m) => m.content === "Answer one.\n\nAnswer two."));
});

test("replies lose citation markers and hidden reasoning", () => {
  assert.equal(cleanReply("<think>plan</think>Which treaty [1][2]? It was signed in 1959 [3]."), "Which treaty? It was signed in 1959.");
  assert.equal(cleanReply('{"a": [1], "b":[2,3], "t":"Nile [4]"}'), '{"a": [1], "b":[2,3], "t":"Nile"}');
  assert.equal(cleanReply("Answer <think>unfinished"), "Answer");
});

const { responsesUrl, responseText } = await import("../lib/llm");
const { resolveApiStyle } = await import("../lib/config");

test("Perplexity uses the Responses API, other providers chat completions", () => {
  assert.equal(resolveApiStyle({ BASE_URL: "https://api.perplexity.ai" }), "responses");
  assert.equal(resolveApiStyle({ BASE_URL: "https://api.perplexity.ai/v1/" }), "responses");
  assert.equal(resolveApiStyle({}), "chat");
  assert.equal(resolveApiStyle({ BASE_URL: "https://api.mistral.ai/v1" }), "chat");
  assert.equal(resolveApiStyle({ BASE_URL: "https://api.perplexity.ai", API_STYLE: "chat" }), "chat");
  assert.equal(responsesUrl("https://api.perplexity.ai"), "https://api.perplexity.ai/v1/responses");
  assert.equal(responsesUrl("https://api.perplexity.ai/v1"), "https://api.perplexity.ai/v1/responses");
  assert.equal(responsesUrl(), "https://api.perplexity.ai/v1/responses");
});

test("the reply text is read from a Responses API result", () => {
  assert.equal(responseText({ output_text: "Hi" }), "Hi");
  assert.equal(responseText({ output: [
    { type: "search_results", results: [] },
    { type: "message", content: [{ type: "output_text", text: "Which " }, { type: "output_text", text: "treaty?" }] },
  ] }), "Which treaty?");
  assert.equal(responseText(null), "");
});

const { modelFields } = await import("../lib/llm");

test("MODEL becomes a preset, a model or a fallback list", () => {
  assert.deepEqual(modelFields("sonar-pro"), { preset: "sonar-pro" });
  assert.deepEqual(modelFields("openai/gpt-4o"), { model: "openai/gpt-4o" });
  assert.deepEqual(modelFields("openai/gpt-4o, xai/grok-4-1"), { models: ["openai/gpt-4o", "xai/grok-4-1"] });
});
