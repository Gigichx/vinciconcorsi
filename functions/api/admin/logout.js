import { clearSession } from "../../_lib/session.js";
import { json, sameOrigin } from "../../_lib/util.js";

export async function onRequestPost({ request }) {
  if (!sameOrigin(request)) {
    return json({ error: "origin" }, { status: 403 });
  }
  return json({ admin: false }, { headers: { "set-cookie": clearSession(request) } });
}
