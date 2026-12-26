const NAMES = ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY", "GOOGLE_GEMINI_API_KEY", "GEMINI_KEY", "GEMINI_API", "GEMINI"];
const clean = (v = "") => v.trim().replace(/^(?:GEMINI_API_KEY\s*=\s*)?["']?|["']$/g, "").trim();
const plain = (n: string) => n.trim().toUpperCase().replace(/[\s-]+/g, "_");

/** Finds the key even if its name has different case, spaces or dashes, or its value was pasted with quotes. */
export function geminiKey(env: Record<string, string | undefined> = process.env): string {
  for (const name of NAMES) for (const k of Object.keys(env)) if (plain(k) === name && clean(env[k])) return clean(env[k]);
  return "";
}
/** Safe to show publicly: never includes a value or a variable name. */
export function keyProblem(env: Record<string, string | undefined> = process.env): string | undefined {
  if (geminiKey(env)) return undefined;
  if (Object.keys(env).some((k) => NAMES.includes(plain(k)))) return "The key is present but empty";
  if (Object.keys(env).some((k) => /^(?:AQ\.|AQ_|AIza)/.test(k.trim()))) return "The key was entered as the name instead of the value";
  return "No Gemini key reached this deployment";
}
