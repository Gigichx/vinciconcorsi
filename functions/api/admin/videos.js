import { fail, json } from "../../_lib/util.js";
import {
  MAX_DESCRIPTION,
  MAX_REQUEST_BYTES,
  MAX_VIDEO_BYTES,
  adminSameOrigin,
  detectVideoType,
  normalizeSection,
  requireAdmin,
  sectionLabel,
  validateTitle,
} from "../../_lib/admin.js";
import { detectPhotoType } from "../../_lib/reviews.js";

function serialize(row) {
  return {
    id: row.id,
    section: row.section,
    sectionLabel: sectionLabel(row.section),
    title: row.title,
    description: row.description || "",
    status: row.status,
    bytes: row.bytes,
    createdAt: row.created_at,
    url: `../api/videos/${row.id}`,
    posterUrl: row.poster_key ? `../api/videos/${row.id}?poster=1` : null,
  };
}

export async function onRequestGet(context) {
  const auth = await requireAdmin(context);
  if (auth instanceof Response) return auth;

  const rows = (
    await context.env.DB.prepare(
      "SELECT * FROM videos ORDER BY created_at DESC LIMIT 200",
    ).all()
  ).results || [];

  return json({ videos: rows.map(serialize) });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const auth = await requireAdmin(context);
  if (auth instanceof Response) return auth;

  if (!adminSameOrigin(request, env)) {
    return fail(403, "origin", "Origine non ammessa.");
  }
  if (!env.FILES) {
    return fail(500, "storage", "L'archivio video non è collegato al progetto.");
  }

  /* Controllo sulla dimensione dichiarata, prima di leggere il corpo:
     così un file troppo grande non entra nemmeno in memoria. */
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_REQUEST_BYTES) {
    return fail(413, "too_large", "Il video supera i 25 MB: comprimilo e riprova.");
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "form", "Invio non valido. Riprova.");
  }

  const file = form.get("video");
  if (!file || typeof file.arrayBuffer !== "function" || !file.size) {
    return fail(400, "video", "Scegli un file video.");
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return fail(413, "too_large", "Il video supera i 25 MB: comprimilo e riprova.");
  }

  const detected = await detectVideoType(file);
  if (!detected) {
    return fail(415, "video_type", "Formati ammessi: MP4, MOV o WebM.");
  }

  const title = validateTitle(form.get("title"));
  if (title.error) {
    return fail(400, "title", "Scrivi un titolo da 3 a 180 caratteri.");
  }

  const section = normalizeSection(form.get("section"));
  if (!section) {
    return fail(400, "section", "Scegli la sezione del carosello.");
  }

  const description = String(form.get("description") || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DESCRIPTION);

  const id = crypto.randomUUID();
  const objectKey = `videos/${id}/${id}.${detected.ext}`;
  const stored = [];

  try {
    await env.FILES.put(objectKey, await file.arrayBuffer(), {
      httpMetadata: { contentType: detected.type },
    });
    stored.push(objectKey);

    let posterKey = null;
    let posterType = null;
    const poster = form.get("poster");
    if (
      poster &&
      typeof poster.arrayBuffer === "function" &&
      poster.size > 0 &&
      poster.size <= 2 * 1024 * 1024
    ) {
      const posterInfo = await detectPhotoType(poster);
      if (posterInfo) {
        posterKey = `videos/${id}/poster.${posterInfo.ext}`;
        posterType = posterInfo.type;
        await env.FILES.put(posterKey, await poster.arrayBuffer(), {
          httpMetadata: { contentType: posterInfo.type },
        });
        stored.push(posterKey);
      }
    }

    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO videos
        (id, section, title, description, object_key, content_type, bytes,
         poster_key, poster_type, status, created_at, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`,
    )
      .bind(
        id,
        section,
        title.value,
        description || null,
        objectKey,
        detected.type,
        file.size,
        posterKey,
        posterType,
        now,
        now,
      )
      .run();

    return json(
      {
        video: serialize({
          id,
          section,
          title: title.value,
          description,
          status: "published",
          bytes: file.size,
          created_at: now,
          poster_key: posterKey,
        }),
      },
      { status: 201 },
    );
  } catch {
    for (const key of stored) await env.FILES.delete(key).catch(() => {});
    return fail(500, "storage", "Caricamento non riuscito. Riprova tra poco.");
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;

  const auth = await requireAdmin(context);
  if (auth instanceof Response) return auth;

  if (!adminSameOrigin(request, env)) {
    return fail(403, "origin", "Origine non ammessa.");
  }

  const id = new URL(request.url).searchParams.get("id") || "";
  if (!id) return fail(400, "id", "Video non indicato.");

  const row = await env.DB.prepare(
    "SELECT object_key, poster_key FROM videos WHERE id = ?",
  )
    .bind(id)
    .first();

  if (!row) return fail(404, "missing", "Video non trovato.");

  if (env.FILES) {
    await env.FILES.delete(row.object_key).catch(() => {});
    if (row.poster_key) await env.FILES.delete(row.poster_key).catch(() => {});
  }

  await env.DB.prepare("DELETE FROM videos WHERE id = ?").bind(id).run();

  return json({ ok: true });
}
