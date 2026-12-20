/** Calls the site's own API from the browser, with clear error messages. */
export async function callApi<T = Record<string, unknown>>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    throw new Error((err as Error).name === "TimeoutError"
      ? "The request took too long. Try a shorter text or try again."
      : "Could not reach the server. Check your internet connection.");
  }
  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  try { data = JSON.parse(text); } catch { /* e.g. a hosting error page */ }
  if (!res.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : "";
    throw new Error(detail || (res.status === 504 ? "The server timed out. Please try again." : `The server returned an error (${res.status}).`));
  }
  if (!data) throw new Error("The server sent an unexpected reply.");
  return data as T;
}
