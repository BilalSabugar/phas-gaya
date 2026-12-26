import { geminiKey, keyProblem } from "@/lib/key";

export const dynamic = "force-dynamic";
export const GET = () => {
  const problem = keyProblem();
  return Response.json({ ai: Boolean(geminiKey()), ...(problem ? { problem, environment: process.env.VERCEL_ENV ?? "local" } : {}) });
};
