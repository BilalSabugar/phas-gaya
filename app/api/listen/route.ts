import { z } from "zod";
import { geminiKey } from "@/lib/key";
import { limited } from "@/lib/limit";
import { judgeCall } from "@/lib/listener";

export const maxDuration = 20;
const Body = z.object({ lines: z.array(z.string().trim().min(1).max(600)).min(1).max(14) });

/** A second opinion on a live call. Nothing is stored. The on-device rules carry on if this fails. */
export async function POST(req: Request) {
  if (!geminiKey()) return Response.json({ error: "AI is off" }, { status: 503 });
  if (limited(req, "listen")) return Response.json({ error: "Too many requests" }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Could not read that" }, { status: 400 });
  try {
    return Response.json(await judgeCall(parsed.data.lines), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[listen]", (err as Error).message.slice(0, 300));
    return Response.json({ error: "No answer" }, { status: 502 });
  }
}
