export const dynamic = "force-dynamic";
export const GET = () => Response.json({ ai: Boolean(process.env.ANTHROPIC_API_KEY) });
