import { z } from "zod";
import { runAgent } from "@/lib/agent";
import { check } from "@/lib/check";
import { extract, merge } from "@/lib/evidence";
import { geminiKey } from "@/lib/key";
import { MOVE_LABEL } from "@/lib/learn";
import { runScripted } from "@/lib/scripted";
import { KIND_LABEL, PHASE_LABEL, type EvidenceKind, type Move, type Phase, type TurnEvent } from "@/lib/types";

export const maxDuration = 60;

const kind = z.enum(Object.keys(KIND_LABEL) as [EvidenceKind, ...EvidenceKind[]]);
const Body = z.object({
  id: z.string().max(40),
  lang: z.enum(["hinglish", "english"]),
  messages: z.array(z.object({ id: z.string().max(40), from: z.enum(["scammer", "kamla"]), text: z.string().trim().min(1).max(1000), at: z.number() })).min(1).max(80),
  evidence: z.array(z.object({ kind, value: z.string().max(300), quote: z.string().max(400), messageId: z.string().max(40), by: z.enum(["pattern", "agent"]) })).max(80),
  strategy: z.object({ phase: z.enum(Object.keys(PHASE_LABEL) as [Phase, ...Phase[]]), scamType: z.string().max(80), tactic: z.string().max(200), reason: z.string().max(300), suspicion: z.number() }).nullable(),
  cases: z.array(z.object({ id: z.string().max(40), title: z.string().max(100), ids: z.array(z.object({ kind, value: z.string().max(300) })).max(30) })).max(60),
  lessons: z.object({
    cases: z.number().int().min(0).max(1000),
    next: z.enum(Object.keys(MOVE_LABEL) as [Move, ...Move[]]).nullable(),
    lines: z.array(z.object({ text: z.string().max(1000), tries: z.number().int().min(0), won: z.number().int().min(0), kept: z.number().int().min(0) })).max(40),
    phases: z.array(z.object({ phase: z.enum(Object.keys(PHASE_LABEL) as [Phase, ...Phase[]]), tries: z.number().int().min(0), won: z.number().int().min(0), kept: z.number().int().min(0) })).max(10),
  }).optional(),
});

// Best effort: each server instance keeps its own count. Set a spend limit on the key as well.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) return Response.json({ error: "Too many messages in a minute. Wait a moment and try again." }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || parsed.data.messages.at(-1)?.from !== "scammer")
    return Response.json({ error: "That message could not be read. Keep it under 1,000 characters." }, { status: 400 });

  const input = parsed.data;
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: TurnEvent) => { try { controller.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch { /* reader left */ } };
      const fresh = merge(input.evidence, extract(input.messages.at(-1)!));
      for (const item of fresh) {
        send({ type: "evidence", item });
        send({ type: "log", item: { at: Date.now(), tool: "Evidence saved", text: `${KIND_LABEL[item.kind]}: ${item.value}` } });
      }
      const full = { ...input, evidence: [...input.evidence, ...fresh] };
      // Blackmail is never left to the model: the scripted engine always stands down.
      const blackmail = check(full.messages.filter((m) => m.from === "scammer").map((m) => m.text).join("\n")).blackmail;
      if (!geminiKey() || blackmail) {
        send({ type: "engine", engine: "scripted" });
        runScripted(full, fresh, send);
      } else {
        let done = false;
        try {
          send({ type: "engine", engine: "ai" });
          await runAgent(full, (e) => { if (e.type === "reply" || e.type === "close") done = true; send(e); });
        } catch (err) {
          console.error("[agent]", (err as Error).message);
          if (!done) {
            send({ type: "engine", engine: "scripted", note: "The AI didn't answer, so a scripted reply was used." });
            runScripted(full, [], send); // the agent has already logged the lookups
          }
        }
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
