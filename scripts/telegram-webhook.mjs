/**
 * Registra il webhook del bot Telegram sul sito.
 *
 *   TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... \
 *   APP_ORIGIN=https://vinciconcorsi.com npm run telegram:webhook
 *
 * Va eseguito una volta, dopo aver messo le variabili nel progetto Pages.
 * Il segreto deve essere lo stesso salvato come TELEGRAM_WEBHOOK_SECRET:
 * Telegram lo rimanda nel header di ogni aggiornamento.
 */
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const origin = (process.env.APP_ORIGIN || "https://vinciconcorsi.com").replace(
  /\/+$/,
  "",
);

if (!token || !secret) {
  console.error(
    "Servono TELEGRAM_BOT_TOKEN e TELEGRAM_WEBHOOK_SECRET nell'ambiente.",
  );
  process.exit(1);
}

if (!/^[A-Za-z0-9_-]{1,256}$/.test(secret)) {
  console.error(
    "Il segreto può contenere solo lettere, numeri, underscore e trattini (max 256).",
  );
  process.exit(1);
}

const url = `${origin}/api/telegram/webhook`;
const response = await fetch(
  `https://api.telegram.org/bot${token}/setWebhook`,
  {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url,
      secret_token: secret,
      allowed_updates: ["callback_query"],
    }),
  },
);

const data = await response.json().catch(() => ({}));

if (!data.ok) {
  console.error("Webhook non registrato:", data.description || response.status);
  process.exit(1);
}

console.log(`Webhook registrato su ${url}`);
