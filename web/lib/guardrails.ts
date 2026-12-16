/**
 * Guardrail 2 from the Python version: catch AI replies that hand the
 * student wording ("you could say...", sample answers, long quotes).
 */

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

export const BLOCKED_TEXT = "(blocked: it suggested wording)";

/** Keep a field only if it follows the golden rule. */
export function guardText(text: unknown): string {
  const s = typeof text === "string" ? text : text == null ? "" : String(text);
  return checkReply(s)[0] ? s : BLOCKED_TEXT;
}
