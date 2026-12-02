import test from "node:test";
import assert from "node:assert/strict";
import {
  allowedChatIds,
  escapeHtml,
  formatReviewMessage,
  parseDecision,
  reviewKeyboard,
  sameSecret,
} from "../functions/_lib/telegram.js";

const ID = "050a90e3-0c2b-4aec-ba34-b107804bdcdb";

test("parseDecision accetta solo i due pulsanti con un id valido", () => {
  assert.deepEqual(parseDecision(`a:${ID}`), { status: "approved", id: ID });
  assert.deepEqual(parseDecision(`r:${ID}`), { status: "rejected", id: ID });

  for (const bad of [
    undefined,
    "",
    "a:",
    `x:${ID}`,
    `a:${ID}x`,
    `a:${ID}:x`,
    "a:123",
    "a",
  ]) {
    assert.equal(parseDecision(bad), null, `accettato per errore: ${String(bad)}`);
  }
});

test("i callback data stanno nei 64 byte di Telegram", () => {
  const [approve, reject] = reviewKeyboard(ID).inline_keyboard[0];
  assert.equal(approve.callback_data, `a:${ID}`);
  assert.equal(reject.callback_data, `r:${ID}`);
  for (const button of [approve, reject]) {
    assert.ok(Buffer.byteLength(button.callback_data) <= 64);
  }
});

test("i chat ID sono solo numeri, separati da virgola", () => {
  assert.deepEqual(allowedChatIds({ TELEGRAM_CHAT_ID: "123, -100, ,abc,456" }), [
    "123",
    "-100",
    "456",
  ]);
  assert.deepEqual(allowedChatIds({}), []);
});

test("il messaggio sfugge l'HTML e mostra nome, stelle ed estratto", () => {
  const text = formatReviewMessage({
    name: "<Mario & Co>",
    percorso: "Carabinieri",
    rating: 4,
    body: "  Prima riga\n\nseconda riga  ",
    photos: 2,
    adminUrl: "https://vinciconcorsi.com/recensioni-admin/",
  });

  assert.match(text, /&lt;Mario &amp; Co&gt;/);
  assert.doesNotMatch(text, /<Mario/);
  assert.match(text, /★★★★☆ 4\/5/);
  assert.match(text, /Prima riga seconda riga/);
  assert.match(text, /2 foto/);
  assert.match(text, /recensioni-admin/);
});

test("escapeHtml copre i tre caratteri pericolosi", () => {
  assert.equal(escapeHtml("<a>&</a>"), "&lt;a&gt;&amp;&lt;/a&gt;");
});

test("sameSecret rifiuta valori vuoti o diversi", () => {
  assert.equal(sameSecret("abc", "abc"), true);
  assert.equal(sameSecret("abc", "abd"), false);
  assert.equal(sameSecret("", ""), false);
  assert.equal(sameSecret("abc", ""), false);
});
