/** A small client for Google's Gemini generateContent API. */
const BASE = () => process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";
const MODEL = () => process.env.GEMINI_MODEL || "gemini-3.8-flash";

export interface Part {
  text?: string; thought?: boolean; thoughtSignature?: string;
  functionCall?: { name: string; id?: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; id?: string; response: Record<string, unknown> };
}
export interface Content { role: "user" | "model"; parts: Part[] }
interface Answer { candidates?: { content?: { parts?: Part[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string }; error?: { status?: string; message?: string } }

export async function callGemini(o: { system: string; contents: Content[]; tools: object[]; mode: "AUTO" | "NONE"; signal: AbortSignal }): Promise<Content> {
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: o.system }] },
    contents: o.contents,
    tools: [{ functionDeclarations: o.tools }],
    toolConfig: { functionCallingConfig: { mode: o.mode } },
    generationConfig: { maxOutputTokens: 6000, thinkingConfig: { thinkingLevel: "low" } },
  });
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE()}/v1beta/models/${MODEL()}:generateContent`, {
      method: "POST", signal: o.signal, body,
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    });
    if (res.status >= 500 && attempt === 0) { await new Promise((r) => setTimeout(r, 800)); continue; }
    const data = (await res.json().catch(() => ({}))) as Answer;
    // The provider's message helps when reading the logs. It never contains the key, which is sent as a header.
    if (!res.ok) throw new Error(`Gemini ${res.status} ${data.error?.status ?? ""} ${(data.error?.message ?? "").slice(0, 300)}`.trim());
    if (data.promptFeedback?.blockReason) throw new Error(`Gemini blocked the message: ${data.promptFeedback.blockReason}`);
    const c = data.candidates?.[0];
    if (c?.finishReason && c.finishReason !== "STOP") throw new Error(`Gemini stopped early: ${c.finishReason}`);
    return { role: "model", parts: c?.content?.parts ?? [] };
  }
}
