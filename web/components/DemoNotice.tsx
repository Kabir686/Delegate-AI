/** Shown whenever the AI is not connected and replies are fixed examples. */
export function DemoBanner() {
  return (
    <div className="demo-banner" role="status">
      <strong>Demo mode:</strong> the AI is not connected, so every result is the same fixed example about Egypt
      and the Nile — not an analysis of your text. Site owner: set <code>PROVIDER=api</code>, <code>API_KEY</code> and{" "}
      <code>MODEL</code> in Vercel, then redeploy.
    </div>
  );
}

export function DemoResultNotice() {
  return (
    <p className="notice" role="note" style={{ marginBottom: "1rem" }}>
      <strong>This is a demo result.</strong> It is a fixed example and does not reflect what you wrote, so it
      cannot be saved. Real feedback appears once the site owner connects an AI model.
    </p>
  );
}
