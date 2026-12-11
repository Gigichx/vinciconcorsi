/**
 * File video pubblico, con supporto alle richieste Range.
 * Senza Range Safari su iOS non riproduce il filmato.
 */
export async function onRequestGet({ params, request, env }) {
  if (!env.FILES) return new Response("Non trovato.", { status: 404 });

  const row = await env.DB.prepare(
    `SELECT object_key, content_type, poster_key, poster_type
     FROM videos WHERE id = ? AND status = 'published'`,
  )
    .bind(params.id)
    .first();

  if (!row) return new Response("Non trovato.", { status: 404 });

  const wantsPoster = new URL(request.url).searchParams.get("poster") === "1";

  if (wantsPoster) {
    if (!row.poster_key) return new Response("Non trovato.", { status: 404 });
    const poster = await env.FILES.get(row.poster_key);
    if (!poster) return new Response("Non trovato.", { status: 404 });
    const headers = new Headers({
      "content-type": row.poster_type || "image/jpeg",
      "cache-control": "public, max-age=31536000, immutable",
    });
    if (poster.httpEtag) headers.set("etag", poster.httpEtag);
    return new Response(poster.body, { headers });
  }

  const range = request.headers.get("range");
  const object = range
    ? await env.FILES.get(row.object_key, { range: request.headers })
    : await env.FILES.get(row.object_key);

  if (!object) return new Response("Non trovato.", { status: 404 });

  const headers = new Headers({
    "content-type": row.content_type || "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
  });

  if (range && object.range) {
    const start = object.range.offset || 0;
    const length = object.range.length || 0;
    headers.set("content-range", `bytes ${start}-${start + length - 1}/${object.size}`);
    headers.set("content-length", String(length));
    if (object.httpEtag) headers.set("etag", object.httpEtag);
    return new Response(object.body, { status: 206, headers });
  }

  headers.set("content-length", String(object.size));
  if (object.httpEtag) headers.set("etag", object.httpEtag);
  return new Response(object.body, { headers });
}
