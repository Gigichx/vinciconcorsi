import { json } from "../_lib/util.js";

const SECTIONS = new Set([
  "carabinieri",
  "polizia-di-stato",
  "guardia-di-finanza",
  "polizia-penitenziaria",
  "generali",
]);

/**
 * Video pubblicati, per il carosello di una sezione del sito.
 * Pubblico: nessun dato dell'area riservata esce da qui.
 */
export async function onRequestGet({ request, env }) {
  const section = new URL(request.url).searchParams.get("section") || "";

  if (section && !SECTIONS.has(section)) {
    return json({ videos: [] }, { status: 200 });
  }

  const query = section
    ? env.DB.prepare(
        "SELECT id, section, title, description, poster_key, created_at FROM videos WHERE status = 'published' AND section = ? ORDER BY created_at DESC LIMIT 40",
      ).bind(section)
    : env.DB.prepare(
        "SELECT id, section, title, description, poster_key, created_at FROM videos WHERE status = 'published' ORDER BY created_at DESC LIMIT 40",
      );

  const rows = (await query.all()).results || [];

  return json(
    {
      videos: rows.map((row) => ({
        id: row.id,
        section: row.section,
        title: row.title,
        description: row.description || "",
        createdAt: row.created_at,
        hasPoster: Boolean(row.poster_key),
      })),
    },
    { headers: { "cache-control": "public, max-age=60" } },
  );
}
