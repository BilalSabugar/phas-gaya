export const dynamic = "force-dynamic";
export const GET = () => Response.json({ ai: Boolean(process.env.GEMINI_API_KEY) });
