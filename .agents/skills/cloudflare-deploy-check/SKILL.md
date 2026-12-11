---
name: cloudflare-deploy-check
description: "Controllo pre-deploy per ConcorsiMind su Cloudflare Pages. Usala prima di ogni deploy o push su main: esegue i test, allinea la versione cache ?v= di CSS e JavaScript in tutte le pagine, verifica lo schema D1, i binding DB e FILES e che cartelle interne come scripts/ o documentazione non finiscano online."
---

# Controllo pre-deploy (Cloudflare Pages)

## Quando usarla

- Prima di `npm run deploy`.
- Prima di un push su `main`, perché `.github/workflows/deploy-cloudflare.yml` pubblica da solo.
- Dopo aver toccato HTML, CSS, JavaScript o `functions/`.

## Procedura

1. Stato del repository
   - `git status` e `git diff`: sai esattamente cosa stai per pubblicare.
   - Nessuna password o token nel diff.

2. Test
   - `node --test tests/*.test.mjs` deve dare 0 errori.
   - Controllo sintattico dei moduli toccati:
     `node --input-type=module --check < assets/JS/site.js`

3. Versione cache `?v=`
   - Se hai modificato `assets/CSS/style.css` o `assets/JS/site.js`, alza la versione in **tutte** le pagine HTML: `?v=AAAAMMGG`, con lo stesso valore ovunque (`-2`, `-3`… per la seconda e terza modifica dello stesso giorno).
   - Se cambiano `assets/JS/content.js` o `assets/JS/whatsapp.mjs`, metti la stessa versione ai loro import dentro `site.js`.
   - Verifica: `grep -o "?v=[0-9-]*" index.html carabinieri/index.html polizia-di-stato/index.html guardia-di-finanza/index.html polizia-penitenziaria/index.html privacy/index.html admin/index.html 404.html | sort -u`
   - Un solo valore diverso da `?v=` non è un errore (per esempio un font); più versioni tra le pagine sì.

4. Schema D1
   - Le tabelle usate dal codice devono esistere in `schema.sql`: `reviews`, `review_photos`, `videos`, `login_limits`.
   - Se hai aggiunto una colonna o una tabella, applica lo schema: `npm run db:local` in sviluppo, `npm run db:remote` in produzione.
   - `npm run db:remote` modifica il database reale: chiedi prima di eseguirlo.

5. Binding
   - In `wrangler.toml`: `[[d1_databases]] binding = "DB"` e `[[r2_buckets]] binding = "FILES"`.
   - I nomi delle risorse non si rinominano con un deploy: il progetto Pages resta `vinciconcorsi`, il D1 e il bucket restano `vinciconcorsi-reviews`.
   - Dopo l'avvio di Wrangler, i log devono elencare `env.DB` e `env.FILES` come `local`.

6. Cosa non deve essere pubblicato
   - `scripts/deploy.sh` copia in `.deploy/` con rsync: resta fuori `tests/`, `scripts/`, `node_modules/`, `.wrangler/`, `.dev.vars*`, `schema.sql`, `wrangler.toml`, `package.json`, `package-lock.json`, `README.md`, `CLAUDE.md`, `AGENTS.md`, `NOTICE.md`, i file di licenza, `.assetsignore`.
   - Restano fuori anche gli screenshot locali: `/admin-*.png`, `/carosello-*.png`, `/preview-*.png`.
   - Se aggiungi una cartella interna, aggiungila alle esclusioni di `scripts/deploy.sh` **e** di `.github/workflows/pages.yml`.
   - Verifica dopo la copia: `find .deploy -maxdepth 1 -mindepth 1 | sort`.

7. Deploy
   - Manuale: `export CLOUDFLARE_ACCOUNT_ID=3eb6edfefd7821715fb6dd9c8b3af582` poi `npm run deploy`.
   - Automatico: push su `main`; il workflow esegue i test e usa lo stesso `scripts/deploy.sh`.
   - Dopo il deploy apri il link `*.pages.dev` stampato da Wrangler e controlla home, una pagina percorso e `/admin/`.

## Segnali di problema

- Test rossi → non pubblicare.
- Versione `?v=` diversa tra le pagine → un browser può tenere il CSS vecchio.
- `wrangler.toml` senza `DB` o `FILES` → le API rispondono 500.
- `schema.sql` senza una tabella usata dal codice → errore D1 in produzione.
- `scripts/` o `tests/` raggiungibili online → esclusione mancante.
