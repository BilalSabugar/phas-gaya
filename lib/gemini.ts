import { geminiKey } from "./key";

/** A small client for Google's Gemini generateContent API. */
const BASE = () => process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";
/** Fast models first: a live chat cannot wait. The next one is tried if a model is busy, slow or out of quota. */
export const models = () => {
  const first = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", backup = "gemini-3.1-flash-lite";
  return [first, backup, first]; // stalls are usually brief, so the first model gets a second chance
};
const PER_TRY = () => Number(process.env.GEMINI_TIMEOUT_MS) || 8_000;

export interface Part {
  text?: string; thought?: boolean; thoughtSignature?: string;
  functionCall?: { name: string; id?: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; id?: string; response: Record<string, unknown> };
}
export interface Content { role: "user" | "model"; parts: Part[] }
interface Answer { candidates?: { content?: { parts?: Part[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string }; error?: { status?: string; message?: string } }

export async function callGemini(o: { system: string; contents: Content[]; tools: object[]; mode: "AUTO" | "NONE"; signal: AbortSignal; /** Models left to try. A failed one is dropped for the rest of the turn. */ models: string[] }): Promise<Content> {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: o.system }] },
    contents: o.contents,
    tools: [{ functionDeclarations: o.tools }],
    toolConfig: { functionCallingConfig: { mode: o.mode } },
    generationConfig: { maxOutputTokens: 6000, thinkingConfig: { thinkingLevel: "low" } },
  });
  for (;;) {
    let res: Response;
    try {
      res = await fetch(`${BASE()}/v1beta/models/${o.models[0]}:generateContent`, {
        method: "POST", body, signal: AbortSignal.any([o.signal, AbortSignal.timeout(PER_TRY())]),
        headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey() },
      });
    } catch (err) {
      if (o.models.length < 2 || o.signal.aborted) throw err;
      o.models.shift(); continue;
    }
    if ((res.status >= 500 || res.status === 429) && o.models.length > 1) { o.models.shift(); continue; }
    const data = (await res.json().catch(() => ({}))) as Answer;
    // The provider's message helps when reading the logs. It never contains the key, which is sent as a header.
    if (!res.ok) throw new Error(`Gemini ${res.status} ${data.error?.status ?? ""} ${(data.error?.message ?? "").slice(0, 300)}`.trim());
    if (data.promptFeedback?.blockReason) throw new Error(`Gemini blocked the message: ${data.promptFeedback.blockReason}`);
    const c = data.candidates?.[0];
    if (c?.finishReason && c.finishReason !== "STOP") throw new Error(`Gemini stopped early: ${c.finishReason}`);
    return { role: "model", parts: c?.content?.parts ?? [] };
  }
}
