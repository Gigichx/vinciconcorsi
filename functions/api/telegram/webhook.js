import { fail, json } from "../../_lib/util.js";
import { setReviewStatus } from "../../_lib/reviews.js";
import {
  allowedChatIds,
  answerCallback,
  decisionLabel,
  editMessageText,
  parseDecision,
  sameSecret,
  statusSuffix,
} from "../../_lib/telegram.js";

/**
 * Webhook chiamato da Telegram per i pulsanti "Approva" e "Rifiuta".
 * Non usa i cookie: l'autenticazione è il segreto nel header impostato
 * con setWebhook, più l'elenco dei chat ID autorizzati.
 */
export async function onRequestPost({ request, env }) {
  if (!env.TELEGRAM_WEBHOOK_SECRET) {
    return fail(503, "config", "Webhook non configurato.");
  }

  const received = request.headers.get("x-telegram-bot-api-secret-token");
  if (!sameSecret(received, env.TELEGRAM_WEBHOOK_SECRET)) {
    return fail(401, "auth", "Richiesta non autorizzata.");
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return fail(400, "body", "Aggiornamento non valido.");
  }

  const query = update?.callback_query;
  if (!query) return json({ ok: true });

  const chatId = String(query.message?.chat?.id ?? query.from?.id ?? "");
  if (!allowedChatIds(env).includes(chatId)) {
    await answerCallback(env, query.id, "Non autorizzato.");
    return json({ ok: true });
  }

  const decision = parseDecision(query.data);
  if (!decision) {
    await answerCallback(env, query.id, "Azione non riconosciuta.");
    return json({ ok: true });
  }

  const decidedBy = `telegram:${query.from?.username || query.from?.id || "admin"}`;
  const changed = await setReviewStatus(
    env,
    decision.id,
    decision.status,
    decidedBy,
    { onlyPending: true },
  );

  await answerCallback(
    env,
    query.id,
    changed ? decisionLabel(decision.status) : "Già decisa o non trovata.",
  );

  /* Il messaggio originale resta come traccia, con l'esito in fondo
     e i pulsanti rimossi. Se la modifica fallisce non è un problema. */
  if (changed && query.message?.message_id) {
    const original = String(query.message.text || "Recensione");
    await editMessageText(
      env,
      chatId,
      query.message.message_id,
      `${original}${statusSuffix(decision.status)}`,
    );
  }

  return json({ ok: true });
}
