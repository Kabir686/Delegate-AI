/**
 * Tools an agent can use besides the AI model: a Wikipedia search (no key
 * needed). It only points the student to where they can verify a claim.
 */
import { config } from "./config";

export type Lookup = { title: string; url: string; snippet: string };

const WIKI_API = "https://en.wikipedia.org/w/api.php";

export async function wikipediaSearch(query: string, limit = 3, timeoutMs = 8000): Promise<Lookup[]> {
  if (!query) return [];
  if (config.provider === "mock") {
    const title = query.replace(/\b\w/g, (c) => c.toUpperCase());
    return [{ title, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`, snippet: "(mock search result)" }];
  }
  const params = new URLSearchParams({ action: "query", list: "search", srsearch: query, srlimit: String(limit), format: "json" });
  try {
    const res = await fetch(`${WIKI_API}?${params}`, {
      headers: { "User-Agent": "Delegate-AI/1.0 (student Model UN practice tool)" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.query?.search ?? []).map((item: { title: string; snippet?: string }) => ({
      title: item.title,
      url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(item.title.replace(/ /g, "_")),
      snippet: (item.snippet ?? "").replace(/<[^>]+>/g, ""),
    }));
  } catch {
    return []; // offline, blocked, timeout... the agent keeps running
  }
}
