const API_BASE = "https://api.telegram.org/bot";
const MAX_EXCERPT = 180;
/** Il bot è spento finché mancano token o destinatari. */
export function telegramConfigured(env) {
  return Boolean(env?.TELEGRAM_BOT_TOKEN && allowedChatIds(env).length);
}

export function allowedChatIds(env) {
  return String(env?.TELEGRAM_CHAT_ID || "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^-?\d+$/.test(id));
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function excerpt(value, max = MAX_EXCERPT) {
  const text = String(value || "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

export function stars(rating) {
  const value = Number(rating);
  if (!Number.isInteger(value) || value < 1 || value > 5) return "";
  return "★".repeat(value) + "☆".repeat(5 - value);
}

/** callback_data resta sotto i 64 byte imposti da Telegram. */
export function reviewKeyboard(id) {
  return {
    inline_keyboard: [
      [
        { text: "✅ Approva", callback_data: `a:${id}` },
        { text: "🚫 Rifiuta", callback_data: `r:${id}` },
      ],
    ],
  };
}

export function formatReviewMessage(review) {
  const lines = ["<b>Nuova recensione</b>", ""];
  const name = escapeHtml(review.name || "Utente Google");
  const percorso = review.percorso
    ? ` · ${escapeHtml(review.percorso)}`
    : "";
  lines.push(`<b>${name}</b>${percorso}`);

  const starLine = stars(review.rating);
  if (starLine) lines.push(`${starLine} ${review.rating}/5`);

  const text = excerpt(review.body);
  if (text) lines.push("", `“${escapeHtml(text)}”`);

  if (review.photos > 0) {
    lines.push("", `${review.photos} foto nell'area riservata`);
  }

  if (review.adminUrl) {
    lines.push(
      "",
      `<a href="${escapeHtml(review.adminUrl)}">Apri l'area riservata</a>`,
    );
  }

  return lines.join("\n");
}

const DECISION_STATUS = { a: "approved", r: "rejected" };

export function parseDecision(data) {
  const match = /^([ar]):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(
    String(data || ""),
  );
  if (!match) return null;
  return { status: DECISION_STATUS[match[1].toLowerCase()], id: match[2].toLowerCase() };
}

export function decisionLabel(status) {
  return status === "approved" ? "Pubblicata ✅" : "Rifiutata 🚫";
}

export function statusSuffix(status) {
  return status === "approved"
    ? "\n\n✅ Pubblicata sul sito."
    : "\n\n🚫 Rifiutata.";
}

/** Confronto a tempo costante per il segreto del webhook. */
export function sameSecret(received, expected) {
  const left = String(received || "");
  const right = String(expected || "");
  if (!right || left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return diff === 0;
}

async function callTelegram(env, method, payload) {
  if (!env?.TELEGRAM_BOT_TOKEN) return { ok: false, error: "config" };

  try {
    const response = await fetch(
      `${API_BASE}${env.TELEGRAM_BOT_TOKEN}/${method}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      },
    );
    return await response.json().catch(() => ({ ok: response.ok }));
  } catch {
    return { ok: false, error: "network" };
  }
}

/**
 * Avvisa i chat ID configurati. Non lancia mai: l'invio della recensione
 * non deve fallire perché Telegram non risponde.
 */
export async function notifyNewReview(env, review) {
  if (!telegramConfigured(env)) return { sent: false, reason: "config" };

  const origin = String(env.APP_ORIGIN || "https://vinciconcorsi.com").replace(
    /\/+$/,
    "",
  );
  const text = formatReviewMessage({
    ...review,
    adminUrl: `${origin}/recensioni-admin/`,
  });
  const keyboard = reviewKeyboard(review.id);

  const results = await Promise.all(
    allowedChatIds(env).map((chatId) =>
      callTelegram(env, "sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: keyboard,
      }),
    ),
  );

  return { sent: results.some((result) => result?.ok), results };
}

export async function answerCallback(env, callbackId, text) {
  if (!callbackId) return { ok: false };
  return callTelegram(env, "answerCallbackQuery", {
    callback_query_id: callbackId,
    text,
    show_alert: false,
  });
}

export async function editMessageText(env, chatId, messageId, text) {
  return callTelegram(env, "editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  });
}
