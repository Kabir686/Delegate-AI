/**
 * Saved sessions live only in this browser (localStorage).
 * Each session has an ISO date so the dashboard can chart progress.
 */
export type ToolId = "debate" | "analyse" | "research" | "score";
export type Saved = { id: string; tool: ToolId; title: string; createdAt: string; data: unknown };

const KEY = "delegateAiSessions";
const EVENT = "delegate-ai-sessions";
export const MAX_SESSIONS = 200;
const TOOLS: ToolId[] = ["debate", "analyse", "research", "score"];

/** Accepts sessions saved by older versions (which had a locale "date" string). */
export function normalise(raw: unknown): Saved | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!TOOLS.includes(r.tool as ToolId)) return null;
  let createdAt = typeof r.createdAt === "string" ? r.createdAt : "";
  if (!createdAt || Number.isNaN(Date.parse(createdAt))) {
    const fromDate = typeof r.date === "string" ? Date.parse(r.date) : NaN;
    const fromId = Number(r.id);
    createdAt = new Date(!Number.isNaN(fromDate) ? fromDate
      : Number.isFinite(fromId) && fromId > 1e12 ? fromId : Date.now()).toISOString();
  }
  return {
    id: String(r.id ?? createdAt),
    tool: r.tool as ToolId,
    title: typeof r.title === "string" ? r.title : "Session",
    createdAt,
    data: r.data ?? {},
  };
}

export function parseSessions(json: unknown): Saved[] {
  const list = Array.isArray(json) ? json : [];
  const seen = new Set<string>();
  return list.map(normalise).filter((s): s is Saved => {
    if (!s || seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function loadSessions(): Saved[] {
  try {
    return parseSessions(JSON.parse(localStorage.getItem(KEY) || "[]"));
  } catch {
    return [];
  }
}

function write(list: Saved[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_SESSIONS)));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    alert("Your browser blocked saving (storage full or private browsing). Try deleting old sessions.");
    return false;
  }
}

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

export function saveSession(tool: ToolId, title: string, data: unknown): string | null {
  const s: Saved = { id: newId(), tool, title, createdAt: new Date().toISOString(), data };
  return write([s, ...loadSessions()]) ? s.id : null;
}
export const deleteSession = (id: string) => write(loadSessions().filter((s) => s.id !== id));
export const clearSessions = () => write([]);

/** Merge sessions from an exported file; returns how many were added. */
export function importSessions(json: unknown): number {
  const current = loadSessions();
  const ids = new Set(current.map((s) => s.id));
  const incoming = parseSessions(json).filter((s) => !ids.has(s.id));
  if (incoming.length && !write(parseSessions([...current, ...incoming]))) return 0;
  return incoming.length;
}

export function onSessionsChange(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener("storage", fn); };
}
