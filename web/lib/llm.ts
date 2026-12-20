/**
 * The ONE place that talks to an AI model. Any OpenAI-compatible provider
 * works (OpenAI, Mistral, Gemini...): set PROVIDER=api, API_KEY, MODEL and,
 * if needed, BASE_URL. PROVIDER=mock gives fake replies and needs no key.
 */
import OpenAI from "openai";
import { config, ConfigError } from "./config";

export type Message = { role: "system" | "user" | "assistant"; content: string };
export type Purpose = "analyse" | "chair_score" | "check_claims" | "debate" | "debrief";

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!config.apiKey) throw new ConfigError("No API_KEY is set. Add it in the Vercel environment variables.");
  if (!config.model) throw new ConfigError("No MODEL is set. Add it in the Vercel environment variables.");
  if (!client) {
    client = new OpenAI({ apiKey: config.apiKey, baseURL: config.baseUrl, timeout: 50_000, maxRetries: 1 });
  }
  return client;
}

export async function askModel(messages: Message[], purpose: Purpose, temperature = 0.7): Promise<string> {
  if (config.provider === "mock") return mockReply(messages, purpose);
  if (config.provider !== "api") {
    throw new ConfigError(`PROVIDER must be "api" or "mock" (it is "${config.provider}").`);
  }
  const res = await getClient().chat.completions.create({ model: config.model, messages: tidyMessages(messages), temperature });
  const content = cleanReply(res.choices[0]?.message?.content ?? "");
  if (!content) throw new Error("The AI model returned an empty reply.");
  return content;
}

/**
 * Some providers (Perplexity, for one) only accept: system message(s) first,
 * then user and assistant turns strictly alternating, starting with the user.
 * This keeps every request in that shape, which every provider accepts:
 * system messages are combined, a conversation that starts with the AI gets a
 * short user turn in front, and back-to-back turns of the same role are joined.
 */
export function tidyMessages(messages: Message[]): Message[] {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content.trim()).filter(Boolean);
  const out: Message[] = system.length ? [{ role: "system", content: system.join("\n\n") }] : [];
  for (const m of messages) {
    if (m.role === "system" || !m.content.trim()) continue;
    const last = out.at(-1);
    if (last && last.role === m.role) last.content += `\n\n${m.content}`;
    else if ((!last || last.role === "system") && m.role === "assistant") {
      out.push({ role: "user", content: "[The session begins.]" }, { ...m });
    } else out.push({ ...m });
  }
  if (out.at(-1)?.role !== "user") out.push({ role: "user", content: "[Continue.]" });
  return out;
}

/** Remove reasoning blocks and citation markers such as [1] or [2][3] that search models add. */
export function cleanReply(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<think>[\s\S]*$/i, "")      // an unfinished reasoning block
    // Citation markers like [1][2], but never a JSON value such as "score": [7].
    .replace(/(?<![:\[,]\s*)[ \t]*(?:\[\d+\])+/g, "")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .trim();
}

/** Models sometimes wrap JSON in ```code fences```. Strip them, then parse. */
export function parseJson(text: string): Record<string, unknown> {
  const cleaned = text.trim().replace(/^```(json)?|```$/gm, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON found in the model's reply.");
  const data = JSON.parse(cleaned.slice(start, end + 1));
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("JSON is not an object.");
  return data;
}

/** Ask for JSON. If the reply is broken, retry once with a firmer request. */
export async function askJson(messages: Message[], purpose: Purpose, requiredKey: string, temperature = 0.3) {
  const reply = await askModel(messages, purpose, temperature);
  try {
    const data = parseJson(reply);
    if (Array.isArray(data[requiredKey])) return data;
  } catch {
    /* fall through to the retry */
  }
  const retry: Message[] = [
    ...messages,
    { role: "assistant", content: reply },
    { role: "user", content: "That was not valid JSON in the shape I asked for. Reply with ONLY the JSON." },
  ];
  const data = parseJson(await askModel(retry, purpose, 0));
  if (!Array.isArray(data[requiredKey])) throw new Error(`The AI reply had no "${requiredKey}" list.`);
  return data;
}

// ---------------------------------------------------------------------------
// Mock mode - pretend AI replies so the site runs with no key.
// ---------------------------------------------------------------------------
const MOCK_DEBATE = [
  "Honourable delegate of Egypt, you speak of a 'fair share'. Which agreement defines that share, and why should Ethiopia be bound by a treaty it never signed?",
  "That does not answer my question. Name the treaty and the year.",
  "Noted. Next: you claim the dam threatens millions. By what percentage will flow to Egypt drop, and what is your source?",
  "Egypt says it is open to dialogue. What exact filling schedule would Egypt accept?",
  "And if Ethiopia accepted that schedule, which body would settle disputes in a drought year?",
  "Final point: why should this Council treat a regional water dispute as a threat to international peace and security?",
];

function mockReply(messages: Message[], purpose: Purpose): string {
  if (purpose === "debate") {
    const turn = messages.filter((m) => m.role === "assistant").length;
    return MOCK_DEBATE[Math.min(turn, MOCK_DEBATE.length - 1)];
  }
  if (purpose === "debrief") {
    return [
      "1. Defended well",
      "- You stayed calm and kept to your country's position throughout.",
      "",
      "2. Still weak",
      "- 'Fair share': you could not name a treaty or a year.",
      "- No data behind the 'millions threatened' claim.",
      "",
      "3. Research next",
      "- The 1959 Nile Waters Agreement: who signed it, and who did not.",
      "- Independent estimates of the dam's effect on downstream flow.",
      "- The 2015 Declaration of Principles and what Egypt agreed to.",
    ].join("\n");
  }
  if (purpose === "analyse") {
    return JSON.stringify({
      weak_points: [
        {
          quote: "fair share of the Nile",
          problem: "No treaty or figure is given to define 'fair'.",
          attack: "Which agreement defines Egypt's 'fair share', and why should Ethiopia accept a colonial-era treaty it never signed?",
        },
        {
          quote: "the dam threatens millions",
          problem: "No data on how much water flow would actually drop.",
          attack: "By what percentage will the dam reduce flow to Egypt, and what is your source?",
        },
        {
          quote: "we are open to dialogue",
          problem: "Vague promise with no concrete proposal.",
          attack: "Egypt says it is open to dialogue, so what exact filling schedule would Egypt accept?",
        },
      ],
    });
  }
  if (purpose === "chair_score") {
    return JSON.stringify({
      scores: [
        { criterion: "Research and knowledge", score: 6, evidence: "Cited the 97% figure but no treaty in POI answers.", work_on: "Know the key treaties and their dates." },
        { criterion: "Country policy", score: 8, evidence: "Stayed close to Egypt's real position throughout.", work_on: "Show awareness of Egypt's past negotiating offers." },
        { criterion: "Argument and rebuttal", score: 5, evidence: "The Sudan POI answer did not address the question.", work_on: "Answer the exact question before adding context." },
        { criterion: "Solutions", score: 4, evidence: "'Legally binding agreement' was never made concrete.", work_on: "Have specific mechanisms ready (who, what, when)." },
        { criterion: "Diplomacy and delivery", score: 8, evidence: "Formal, respectful tone in every answer.", work_on: "Keep answers shorter under time pressure." },
      ],
      overall: "A diplomatic delegate with a solid grasp of Egypt's position. Needs harder evidence and concrete solutions.",
    });
  }
  return JSON.stringify({
    claims: [
      { text: "Ninety-seven percent of our fresh water comes from this river", type: "statistic", has_source: false, status: "needs_source", why: "Key statistic with no citation.", search_query: "Egypt Nile water dependence" },
      { text: "the dam is 50 percent complete", type: "statistic", has_source: false, status: "possibly_outdated", why: "Construction status changes; this may be years old.", search_query: "Grand Ethiopian Renaissance Dam" },
      { text: "the 1959 Nile Waters Agreement signed by all Nile Basin countries", type: "treaty", has_source: false, status: "check_accuracy", why: "Check who actually signed this agreement.", search_query: "1959 Nile Waters Agreement" },
      { text: "the 2015 Declaration of Principles (UN Treaty Collection)", type: "treaty", has_source: true, status: "ok", why: "Cited with a source.", search_query: "" },
    ],
  });
}
