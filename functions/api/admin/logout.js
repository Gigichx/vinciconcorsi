import { fail, json } from "../../_lib/util.js";
import { adminSameOrigin, clearCookie } from "../../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  if (!adminSameOrigin(request, env)) {
    return fail(403, "origin", "Origine non ammessa.");
  }
  return json({ ok: true }, { headers: { "set-cookie": clearCookie(request) } });
}
