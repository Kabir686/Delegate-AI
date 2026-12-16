"use client";

import { useEffect, useState } from "react";

const KEY = "delegateAiCookieNotice";

export default function CookieBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { setShow(localStorage.getItem(KEY) !== "ok"); } catch { /* storage blocked */ }
  }, []);
  if (!show) return null;
  return (
    <div className="cookie-banner" role="region" aria-label="Cookie notice">
      <span>We only use essential cookies for sign-in and your browser’s storage for saved sessions. No tracking.</span>
      <button type="button" onClick={() => { try { localStorage.setItem(KEY, "ok"); } catch {} setShow(false); }}>OK</button>
    </div>
  );
}
