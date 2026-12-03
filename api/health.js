import { neon } from "@neondatabase/serverless";

let sql;

function getSql() {
  if (!process.env.POSTGRES_URL) {
    throw new Error("POSTGRES_URL is not configured.");
  }
  if (!sql) sql = neon(process.env.POSTGRES_URL);
  return sql;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    await getSql()`SELECT 1`;
    return res.status(200).json({
      ok: true,
      service: "ashguard-api",
      time: new Date().toISOString(),
      database: "connected",
      aiMode: process.env.GEMINI_API_KEY || process.env.AI_API_KEY ? "live" : "demo",
    });
  } catch (error) {
    console.error("[AshGuard health] Neon check failed:", error?.name || "Error");
    return res.status(503).json({
      ok: false,
      service: "ashguard-api",
      database: "unavailable",
      error: "The service is not ready.",
    });
  }
}
