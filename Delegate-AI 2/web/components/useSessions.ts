"use client";

import { useEffect, useState } from "react";
import { loadSessions, onSessionsChange, type Saved } from "@/lib/sessions";

/** Saved sessions, kept up to date. null until the browser has loaded them. */
export function useSessions() {
  const [sessions, setSessions] = useState<Saved[] | null>(null);
  useEffect(() => {
    const refresh = () => setSessions(loadSessions());
    refresh();
    return onSessionsChange(refresh);
  }, []);
  return sessions;
}
