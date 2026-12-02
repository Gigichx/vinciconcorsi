import { fail, json, sameOrigin } from "../../_lib/util.js";
import { createSession } from "../../_lib/session.js";

async function digest(value) {
  return new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(String(value)),
    ),
  );
}

async function samePassword(received, expected) {
  if (!expected) return false;
  const [left, right] = await Promise.all([digest(received), digest(expected)]);
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left[index] ^ right[index];
  }
  return diff === 0;
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) {
    return fail(403, "origin", "Origine non ammessa.");
  }

  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    return fail(503, "config", "Accesso non configurato.");
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return fail(400, "body", "Richiesta non valida.");
  }

  const password = String(payload?.password || "");
  if (!(await samePassword(password, env.ADMIN_PASSWORD))) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return fail(401, "auth", "Password errata.");
  }

  const cookie = await createSession(
    request,
    { sub: "admin", name: "Moderazione", admin: true },
    env.SESSION_SECRET,
  );

  return json({ admin: true }, { headers: { "set-cookie": cookie } });
}
