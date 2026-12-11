import { fail, json } from "../../_lib/util.js";
import {
  adminSameOrigin,
  checkLoginLimit,
  clearLoginLimit,
  createSession,
  loginKey,
  registerFailure,
  requireAdmin,
  sameValue,
  sessionCookie,
} from "../../_lib/admin.js";

/** GET: dice se la sessione è ancora valida. */
export async function onRequestGet(context) {
  const auth = await requireAdmin(context);
  if (auth instanceof Response) return auth;
  return json({ user: auth.user });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!adminSameOrigin(request, env)) {
    return fail(403, "origin", "Origine non ammessa.");
  }

  if (!env.ADMIN_USER || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    return fail(
      500,
      "config",
      "Accesso non configurato: mancano ADMIN_USER, ADMIN_PASSWORD o SESSION_SECRET.",
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return fail(400, "form", "Invio non valido.");
  }

  const user = String(body?.user || "").trim().slice(0, 80);
  const password = String(body?.password || "").slice(0, 200);
  if (!user || !password) {
    return fail(400, "fields", "Inserisci utente e password.");
  }

  const key = await loginKey(request, env);
  const limit = await checkLoginLimit(env, key);

  /* Il limite si controlla prima della password: uno script non arriva
     nemmeno a provarla. */
  if (limit.blocked) {
    return json(
      { error: "rate", message: "Troppi tentativi. Riprova più tardi." },
      { status: 429, headers: { "retry-after": String(limit.retryAfter) } },
    );
  }

  const userOk = await sameValue(user, env.ADMIN_USER);
  const passwordOk = await sameValue(password, env.ADMIN_PASSWORD);

  if (!userOk || !passwordOk) {
    const failure = await registerFailure(env, key, limit.row);
    const headers = {};
    if (failure.retryAfter) headers["retry-after"] = String(failure.retryAfter);
    return json(
      {
        error: "credentials",
        message: failure.retryAfter
          ? "Troppi tentativi: attendi qualche minuto e riprova."
          : "Utente o password non corretti.",
      },
      { status: failure.retryAfter ? 429 : 401, headers },
    );
  }

  await clearLoginLimit(env, key);
  const session = await createSession(env, env.ADMIN_USER);

  return json(
    { user: env.ADMIN_USER },
    { headers: { "set-cookie": sessionCookie(request, session.token, session.maxAge) } },
  );
}
