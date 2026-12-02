import { fail } from "../_lib/util.js";

/** Le vecchie rotte /api/auth/* e ogni altro endpoint rimosso rispondono 404. */
export function onRequest() {
  return fail(404, "not_found", "Risorsa non trovata.");
}
