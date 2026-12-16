/**
 * The ONE place that talks to an AI model. Any OpenAI-compatible provider
 * works (OpenAI, Mistral, Gemini...): set PROVIDER=api, API_KEY, MODEL and,
 * if needed, BASE_URL. PROVIDER=mock gives fake replies and needs no key.
 */
import OpenAI from "openai";
import { config, ConfigError } from "./config";

export type Message = { role: "system" | "user" | "assistant"; content: string };
export type Purpose = "analyse" | "chair_score" | "check_claims";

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
  if (config.provider === "mock") return mockReply(purpose);
  if (config.provider !== "api") {
    throw new ConfigError(`PROVIDER must be "api" or "mock" (it is "${config.provider}").`);
  }
  const res = await getClient().chat.completions.create({ model: config.model, messages, temperature });
  const content = res.choices[0]?.message?.content;
  if (!content) throw new Error("The AI model returned an empty reply.");
  return content.trim();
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
function mockReply(purpose: Purpose): string {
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
