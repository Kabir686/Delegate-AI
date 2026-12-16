/** Saved sessions live only in this browser (localStorage). */
export type ToolId = "analyse" | "research" | "score";
export type Saved = { id: string; tool: ToolId; title: string; date: string; data: unknown };

const KEY = "delegateAiSessions";
const EVENT = "delegate-ai-sessions";

export function loadSessions(): Saved[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(list: Saved[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    alert("Your browser blocked saving (storage full or private browsing).");
    return false;
  }
}

export function saveSession(tool: ToolId, title: string, data: unknown) {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());
  return write([{ id, tool, title, date: new Date().toLocaleString(), data }, ...loadSessions()]);
}
export const deleteSession = (id: string) => write(loadSessions().filter((s) => s.id !== id));
export const clearSessions = () => write([]);
export function onSessionsChange(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener("storage", fn); };
}
