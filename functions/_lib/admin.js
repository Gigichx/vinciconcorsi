import {
  b64urlEncode,
  decodeJson,
  encodeJson,
  fail,
  readCookie,
  serializeCookie,
} from "./util.js";

export const SESSION_COOKIE = "vc_admin";
const SESSION_MS = 12 * 60 * 60 * 1000;

export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
export const MAX_REQUEST_BYTES = MAX_VIDEO_BYTES + 4 * 1024 * 1024;
export const MAX_POSTER_BYTES = 2 * 1024 * 1024;
export const MAX_TITLE = 180;
export const MAX_DESCRIPTION = 300;

export const SECTIONS = [
  { id: "carabinieri", label: "Carabinieri" },
  { id: "polizia-di-stato", label: "Polizia di Stato" },
  { id: "guardia-di-finanza", label: "Guardia di Finanza" },
  { id: "polizia-penitenziaria", label: "Polizia Penitenziaria" },
  { id: "generali", label: "Video generici" },
];

export function sectionLabel(id) {
  return SECTIONS.find((section) => section.id === id)?.label || "Video";
}

const encoder = new TextEncoder();

async function hmac(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return b64urlEncode(new Uint8Array(signature));
}

async function digest(value) {
  return new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(String(value))),
  );
}

/** Confronto a tempo costante: le stesse operazioni per ogni risposta. */
export async function sameValue(left, right) {
  const [a, b] = await Promise.all([digest(left), digest(right)]);
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Impronta della rete: serve al limite dei tentativi, non identifica la persona. */
export async function loginKey(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "locale";
  const bytes = await digest(`${env.SESSION_SECRET || "vc"}:login:${ip}`);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createSession(env, user) {
  const payload = encodeJson({ u: user, exp: Date.now() + SESSION_MS });
  const token = `${payload}.${await hmac(payload, env.SESSION_SECRET)}`;
  return { token, maxAge: Math.floor(SESSION_MS / 1000) };
}

export async function readSession(request, env) {
  if (!env.SESSION_SECRET) return null;

  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = await hmac(payload, env.SESSION_SECRET);
  if (!(await sameValue(signature, expected))) return null;

  let session;
  try {
    session = decodeJson(payload);
  } catch {
    return null;
  }
  if (!session || typeof session.exp !== "number") return null;
  if (session.exp < Date.now()) return null;
  return session;
}

export function sessionCookie(request, token, maxAge) {
  return serializeCookie(request, SESSION_COOKIE, token, { maxAge });
}

export function clearCookie(request) {
  return serializeCookie(request, SESSION_COOKIE, "", { maxAge: 0 });
}

/**
 * Stessa origine, più eventuali origini dichiarate in EXTRA_ORIGINS.
 * EXTRA_ORIGINS serve solo in locale (anteprima dietro un proxy che cambia
 * l'host); in produzione non è impostata.
 */
export function adminSameOrigin(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  if (origin === new URL(request.url).origin) return true;
  const extra = String(env.EXTRA_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return extra.includes(origin);
}

/** Restituisce { user } oppure una Response di errore da rilanciare. */
export async function requireAdmin({ request, env }) {
  if (!env.SESSION_SECRET) {
    return fail(500, "config", "Manca SESSION_SECRET nel progetto Pages.");
  }
  const session = await readSession(request, env);
  if (!session) return fail(401, "auth", "Accesso richiesto.");
  return { user: session.u };
}

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const BLOCK_STEPS = [
  15 * 60 * 1000,
  30 * 60 * 1000,
  60 * 60 * 1000,
  24 * 60 * 60 * 1000,
];

export async function checkLoginLimit(env, key) {
  const row = await env.DB.prepare(
    "SELECT failures, level, window_start, blocked_until FROM login_limits WHERE key = ?",
  )
    .bind(key)
    .first();

  if (!row) return { blocked: false, row: null };

  const until = row.blocked_until ? Date.parse(row.blocked_until) : 0;
  if (until > Date.now()) {
    return {
      blocked: true,
      retryAfter: Math.ceil((until - Date.now()) / 1000),
      row,
    };
  }
  return { blocked: false, row };
}

export async function registerFailure(env, key, row) {
  const now = Date.now();
  let failures = row?.failures || 0;
  let level = row?.level || 0;
  let windowStart = row?.window_start ? Date.parse(row.window_start) : now;

  if (!row || !Number.isFinite(windowStart) || now - windowStart > WINDOW_MS) {
    failures = 0;
    windowStart = now;
  }

  failures += 1;
  let blockedUntil = null;
  let retryAfter = 0;

  if (failures >= MAX_FAILURES) {
    level = Math.min(level + 1, BLOCK_STEPS.length);
    const wait = BLOCK_STEPS[level - 1];
    blockedUntil = new Date(now + wait).toISOString();
    retryAfter = Math.ceil(wait / 1000);
    failures = 0;
    windowStart = now;
  }

  await env.DB.prepare(
    `INSERT INTO login_limits (key, failures, level, window_start, blocked_until, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       failures = excluded.failures,
       level = excluded.level,
       window_start = excluded.window_start,
       blocked_until = excluded.blocked_until,
       updated_at = excluded.updated_at`,
  )
    .bind(
      key,
      failures,
      level,
      new Date(windowStart).toISOString(),
      blockedUntil,
      new Date(now).toISOString(),
    )
    .run();

  return { retryAfter };
}

export async function clearLoginLimit(env, key) {
  await env.DB.prepare("DELETE FROM login_limits WHERE key = ?")
    .bind(key)
    .run();
}

export function cleanText(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function validateTitle(value) {
  const title = cleanText(value, MAX_TITLE);
  if (title.length < 3) return { error: "title" };
  return { value: title };
}

export function normalizeSection(value) {
  const id = String(value || "").trim();
  return SECTIONS.some((section) => section.id === id) ? id : "";
}

/** Riconosce MP4, MOV e WebM dai primi byte, non dal tipo dichiarato. */
export async function detectVideoType(file) {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());

  if (head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
    const brand = String.fromCharCode(head[8], head[9], head[10], head[11]);
    if (brand === "qt  ") return { type: "video/quicktime", ext: "mov" };
    return { type: "video/mp4", ext: "mp4" };
  }

  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return { type: "video/webm", ext: "webm" };
  }

  return null;
}
