import { fail, json, sameOrigin } from "../_lib/util.js";
import { notifyNewReview } from "../_lib/telegram.js";
import {
  MAX_BODY,
  MAX_PHOTOS,
  listReviews,
  readUploads,
} from "../_lib/reviews.js";

const MESSAGES = {
  too_short: "Il testo è troppo breve: racconta l'esperienza in almeno 40 caratteri.",
  rating: "Scegli una valutazione da 1 a 5 stelle.",
  too_long: `Il testo supera i ${MAX_BODY} caratteri.`,
  too_many_photos: `Puoi allegare al massimo ${MAX_PHOTOS} foto.`,
  too_large: "Le foto sono troppo pesanti: il limite è 5 MB ciascuna.",
  photo_too_large: "Ogni foto deve pesare al massimo 5 MB.",
  photo_type: "Le foto devono essere JPEG, PNG o WebP.",
  consent: "Serve il consenso alla pubblicazione.",
  name: "Inserisci nome e cognome.",
  form: "Invio non valido. Riprova.",
};

export async function onRequestGet({ env }) {
  const reviews = await listReviews(env, "approved");
  return json(
    { reviews },
    { headers: { "cache-control": "public, max-age=60" } },
  );
}

async function digest(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!sameOrigin(request)) {
    return fail(403, "origin", "Origine non ammessa.");
  }

  const upload = await readUploads(request);
  if (upload.spam) {
    /* Al bot rispondiamo come se fosse andata: nessun dato salvato. */
    return json({ review: { status: "pending" } }, { status: 201 });
  }
  if (upload.error) {
    return fail(400, upload.error, MESSAGES[upload.error] || MESSAGES.form);
  }

  /* Impronta tecnica al posto dell'indirizzo IP: serve solo a limitare
     gli invii ripetuti e non permette di risalire alla persona. */
  const ip = request.headers.get("cf-connecting-ip") || "locale";
  const day = new Date().toISOString().slice(0, 10);
  const source = `anon:${await digest(`${env.SESSION_SECRET || "vc"}:${day}:${ip}`)}`;

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM reviews WHERE google_sub = ? AND created_at > ?",
  )
    .bind(source, since)
    .first();

  if ((recent?.total || 0) >= 3) {
    return fail(
      429,
      "rate",
      "Hai inviato troppe recensioni oggi. Riprova domani.",
    );
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const author = `${upload.value.name} ${upload.value.surname}`;

  await env.DB.prepare(
    `INSERT INTO reviews
      (id, google_sub, author_name, body, percorso, rating, status, created_at)
     VALUES (?, ?, ?, ?, NULL, ?, 'pending', ?)`,
  )
    .bind(id, source, author, upload.value.body, upload.value.rating, now)
    .run();

  const canStorePhotos = Boolean(env.FILES);
  const stored = [];

  if (canStorePhotos) {
    try {
      for (const [position, photo] of upload.value.photos.entries()) {
        const photoId = crypto.randomUUID();
        const key = `reviews/${id}/${photoId}.${photo.ext}`;
        await env.FILES.put(key, await photo.file.arrayBuffer(), {
          httpMetadata: { contentType: photo.type },
        });
        stored.push({ key, photoId });

        await env.DB.prepare(
          `INSERT INTO review_photos
            (id, review_id, object_key, content_type, position, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
          .bind(photoId, id, key, photo.type, position, now)
          .run();
      }
    } catch {
      for (const item of stored) await env.FILES.delete(item.key).catch(() => {});
      await env.DB.prepare("DELETE FROM review_photos WHERE review_id = ?")
        .bind(id)
        .run()
        .catch(() => {});
      await env.DB.prepare("DELETE FROM reviews WHERE id = ?")
        .bind(id)
        .run()
        .catch(() => {});
      return fail(
        500,
        "storage",
        "Non siamo riusciti a salvare le foto. Riprova tra poco.",
      );
    }
  }

  const notification = notifyNewReview(env, {
    id,
    name: author,
    percorso: "",
    rating: upload.value.rating,
    body: upload.value.body,
    photos: stored.length,
  }).catch(() => {});

  if (typeof context.waitUntil === "function") context.waitUntil(notification);
  else await notification;

  const payload = { review: { status: "pending" } };
  if (!canStorePhotos && upload.value.photos.length) {
    payload.warning =
      "Recensione salvata senza le foto: l'archivio delle immagini non è ancora attivo. Se vuoi pubblicarle, scrivici su WhatsApp.";
  }

  return json(payload, {
    status: 201,
    headers: { "cache-control": "no-store" },
  });
}
