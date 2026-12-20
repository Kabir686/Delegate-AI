/**
 * Guardrail 2 from the Python version: catch AI replies that hand the
 * student wording ("you could say...", sample answers, long quotes).
 */

/** Guardrail 1: the STUDENT asks the AI to do the work ("write it for me"). */
export const WRITE_FOR_ME = new RegExp(
  String.raw`\b(write|draft|rewrite|reword|improve|fix)\b.*\b(speech|paper|answer|reply|` +
    String.raw`clause|resolution|for me|it)\b`,
  "i",
);
export const REFUSAL = "I won't write it for you, that's the whole point. Try answering in your own words, even roughly.";

/** Guardrail 2: the AI tries to hand the student wording anyway. */
const LEAK_PHRASES = new RegExp(
  String.raw`\b(you (could|should|might|can) (say|write|argue that)|try saying|` +
    String.raw`here'?s (a|an|your|my) (draft|version|speech|opening|answer|reply)|` +
    String.raw`suggested (wording|answer|reply|sentence)|` +
    String.raw`a (better|stronger) (answer|reply|response) (would be|is)|` +
    String.raw`instead,? (say|write)|rephrase (it|this) as|sample (answer|speech|reply))\b`,
  "i",
);
const LONG_QUOTE = /["“]([^"”]{0,600})["”]/g;

/** Returns [ok, reason]. Not ok = the text looks like wording for the student. */
export function checkReply(reply: string): [boolean, string] {
  if (LEAK_PHRASES.test(reply)) return [false, "suggests wording"];
  for (const m of reply.matchAll(LONG_QUOTE)) {
    if (m[1].trim().split(/\s+/).length >= 25) return [false, "long quoted passage"];
  }
  return [true, ""];
}

export const BLOCKED_REPLY = "(The agent tried to give you wording, so that reply was blocked. Answer in your own words.)";
export const BLOCKED_TEXT = "(blocked: it suggested wording)";

/** Keep a field only if it follows the golden rule. */
export function guardText(text: unknown): string {
  const s = typeof text === "string" ? text : text == null ? "" : String(text);
  return checkReply(s)[0] ? s : BLOCKED_TEXT;
}
