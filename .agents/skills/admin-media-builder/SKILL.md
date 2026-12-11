---
name: admin-media-builder
description: "Regole per l'area riservata /admin/ di ConcorsiMind e per i media caricati. Usala quando tocchi accesso, sessione, caricamento video, poster, recensioni con foto, streaming Range o limiti anti-abuso: copre il tetto di 25 MB lato client e Content-Length, le risposte 206 per Safari iOS, il rate limit su D1 login_limits e il blocco di indicizzazione in robots.txt."
---

# Area riservata e media

## Quando usarla

- Modifichi `admin/index.html`, `assets/JS/admin.js`, `assets/CSS/admin.css`.
- Modifichi `functions/api/admin/*`, `functions/_lib/admin.js`, `functions/api/videos*`, `functions/api/reviews`, `functions/api/photos/[id]`.
- Cambi limiti di upload, sessioni, tentativi di accesso, poster o streaming.

## Accesso

- Pagina: `/admin/` con login utente e password.
- Credenziali: solo `ADMIN_USER` e `ADMIN_PASSWORD` da `.dev.vars` in locale, segreti del progetto Pages in produzione. Mai nel codice o nel repository.
- Sessione `vc_admin`: cookie firmato HMAC con `SESSION_SECRET`, 12 ore, `HttpOnly`, `Secure` su https. Ogni mutazione richiede la stessa origine.
- Rate limit in D1, tabella `login_limits`: cinque errori in quindici minuti aprono un blocco progressivo (15, 30, 60 minuti, 24 ore). Il contatore vive nel database, non in memoria.
- `robots.txt` contiene `Disallow: /admin/`; la pagina ha `noindex`. Non rimuoverli.

## Caricamento video

- Limite 25 MB, controllato in tre punti:
  1. nel browser, prima dell'invio;
  2. sulla `Content-Length` dichiarata, prima di leggere il modulo;
  3. sulla dimensione effettiva del file salvato in R2.
- Campi del modulo: `video` (obbligatorio), `poster` (facoltativo), `title`, `section`, `description`.
- Sezioni ammesse: `carabinieri`, `polizia-di-stato`, `guardia-di-finanza`, `polizia-penitenziaria`, `generali`.
- Il video caricato è `published` subito e compare in testa al carosello della sezione scelta. Oggi è collegata la pagina Carabinieri (`data-videos-feed`).
- Poster consigliato 9:16; se manca, la scheda usa lo sfondo scuro.

## Streaming e Safari iOS

- `GET /api/videos/[id]` deve rispondere alle richieste `Range` con **206** e `Content-Range`, `Accept-Ranges: bytes`, `Content-Length` del blocco.
- Safari iOS non riproduce un filmato servito senza Range: non semplificare la route a un 200 completo.
- Gli endpoint pubblici mostrano solo i video `published`.

## Recensioni e foto (stessa area)

- Invio anonimo, nessuna approvazione: la recensione è pubblica appena inviata.
- Limite tecnico: tre invii nelle 24 ore per impronta di rete (non l'IP), più un campo esca.
- Foto: massimo tre, JPEG/PNG/WebP, validate dai byte iniziali; l'archivio è R2.
- Nessun dato personale in più di quelli pubblicati: niente email, niente IP salvato.

## Controlli minimi

- Login riuscito, elenco video e caricamento di prova con un file piccolo.
- Richiesta con `Range: bytes=0-1023` → 206.
- `DELETE /api/admin/videos?id=…` → 200 e file non più servito.
- `grep -n "Disallow: /admin/" robots.txt`.
- `node --test tests/*.test.mjs`.

## Errori da evitare

- Alzare il limite oltre 25 MB senza una decisione esplicita.
- Leggere il file in memoria prima di controllare `Content-Length`.
- Rimuovere il controllo della stessa origine: apre il pannello a richieste esterne.
- Mettere credenziali in `admin.js`, nei test o nei commenti.
- Toccare `login_limits` a mano in produzione: si azzera da sola quando la finestra scade.
