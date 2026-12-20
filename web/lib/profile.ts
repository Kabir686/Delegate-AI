/** The delegate's profile: fills in the tools' forms. Stored in this browser only. */
export type Profile = { country: string; committee: string; topic: string; opponent: string; others: string };
export const EMPTY_PROFILE: Profile = { country: "", committee: "", topic: "", opponent: "", others: "" };
const KEY = "delegateAiProfile";

export function loadProfile(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "{}");
    return Object.fromEntries(Object.keys(EMPTY_PROFILE).map((k) => [k, typeof p?.[k] === "string" ? p[k] : ""])) as Profile;
  } catch {
    return { ...EMPTY_PROFILE };
  }
}

export function saveProfile(p: Profile): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
