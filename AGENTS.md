# AGENTS.md — regole operative per ConcorsiMind

Queste regole valgono per ogni agente che lavora sul repository. In caso di dubbio, prevalgono le istruzioni del responsabile del progetto.

## 1. Stile di risposta

- Sii diretto, schietto e schematico. Niente giri di parole: vai subito al punto.
- Rispondi in italiano, con frasi brevi e voce attiva.
- Dichiara solo ciò che hai verificato. Se non hai eseguito un controllo, scrivilo.
- Non aprire con «Fatto» o «Funziona»: parti da cosa hai cambiato e da cosa hai visto.

## 2. Anteprima locale

- **Non avviare mai l'anteprima integrata di Freebuff.**
- Per il sito completo usa Wrangler: `npm run dev` (`npx wrangler pages dev . --port 8788`). Porta 3000 se la 8788 è occupata.
- Per le sole pagine statiche usa `python3 -m http.server 8000`, come nel README.
- Con `python3 -m http.server` le Functions non esistono: l'area riservata e le API non rispondono. Usa Wrangler per quelle.
- Avvia i server su `127.0.0.1`, non su `0.0.0.0`.

## 3. Sicurezza

- Non scrivere mai password, token o segreti nel codice, nei test, nei commit o nelle risposte.
- In locale i valori stanno in `.dev.vars` (ignorato da git, modello in `.dev.vars.example`).
- In produzione stanno nei segreti del progetto Cloudflare Pages (`SESSION_SECRET`, `ADMIN_USER`, `ADMIN_PASSWORD`). Non metterli in `wrangler.toml`.
- Non stampare il contenuto di `.dev.vars` nei log e non incollare segreti nei file pubblicati.
- Prima di un commit controlla il diff con `git diff` e verifica che non contenga credenziali.

## 4. Lettura obbligatoria

- Prima di ogni modifica leggi `AGENTS.md` e `CLAUDE.md`.
- Controlla anche lo stato reale del repository: `git status`, i file che stai per toccare, i test.
- Se una regola di `CLAUDE.md` e una di `AGENTS.md` sono in conflitto, fermati e segnala il conflitto.

## Riferimenti rapidi

- Progetto statico senza build: HTML, CSS e JavaScript nativi. Le uniche dipendenze sono Wrangler (sviluppo) e le librerie in `assets/vendor`.
- Backend: Cloudflare Pages Functions in `functions/`, database D1 `vinciconcorsi-reviews`, bucket R2 `vinciconcorsi-reviews` (binding `DB` e `FILES`).
- Deploy manuale: `npm run deploy` (`scripts/deploy.sh`). Deploy automatico: push su `main` (`.github/workflows/deploy-cloudflare.yml`).
- Dominio: `https://concorsimind.com`. Il vecchio `vinciconcorsi.com` reindirizza con 301.
- Verifiche: `node --test tests/*.test.mjs`.
- Skill `seo-audit`: usa solo strumenti gratuiti (Google Search Console, PageSpeed Insights, Rich Results Test). Ignora qualsiasi tool a pagamento e i dati di analytics: il progetto non li usa.
- Skill: stanno in `.agents/skills/<nome>/SKILL.md` (i collegamenti sono in `.claude/skills/`). Leggi quella pertinente prima di lavorare: `cloudflare-deploy-check` per il deploy, `admin-media-builder` per `/admin/` e i media, `seo-domain-audit` per testi, canonical e redirect; le altre cinque (`wrangler`, `workers-best-practices`, `workers-development`, `seo-audit`, `web-design-guidelines`) sono esterne e valgono solo se non contraddicono `CLAUDE.md`.
