# Vinciconcorsi

Anteprima in italiano con homepage e quattro percorsi dedicati a Carabinieri, Polizia di Stato, Guardia di Finanza e Polizia Penitenziaria. Il sito resta statico — HTML, CSS e JavaScript, nessun framework e nessuna build — con un'eccezione: le recensioni con moderazione usano Cloudflare Pages Functions, un database D1 e un bucket R2.

## Avvio

### Solo sito statico

```sh
python3 -m http.server 8000
```

Apri <http://localhost:8000/>. Le pagine dei percorsi sono:

- <http://localhost:8000/carabinieri/>
- <http://localhost:8000/polizia-di-stato/>
- <http://localhost:8000/guardia-di-finanza/>
- <http://localhost:8000/polizia-penitenziaria/>

Così il form delle recensioni resta chiuso: le API non esistono e la pagina funziona comunque con le recensioni già nell'HTML.

### Sito completo, con login e recensioni

Serve Node e una volta sola `npm install`; poi:

```sh
cp .dev.vars.example .dev.vars   # inserisci SESSION_SECRET e ADMIN_PASSWORD
npm run db:local                 # crea le tabelle D1 locali
npm run dev                      # http://localhost:8788
```

Il server è Wrangler: serve il sito con le Functions, il database e l'archivio foto locali. Le credenziali Google reali vanno in `.dev.vars`, che non si committa.

Per fermare il server: `Ctrl+C`.

## Controlli

```sh
node --input-type=module --check < assets/JS/content.js
node --input-type=module --check < assets/JS/site.js
node --test tests/*.test.mjs
```

I test verificano la validazione del numero WhatsApp, la coerenza tra ogni pulsante WhatsApp (`data-wa`) e il relativo `href` statico, l'indicizzazione delle pagine pubbliche (canonical, dati strutturati, `robots.txt` e `sitemap.xml`), il modulo delle recensioni senza Google e l'assenza di prezzi o link vuoti. Controllano anche che ogni pagina abbia un solo `h1`, un `main`, lo skip link e nessun `id` duplicato. Se cambi i messaggi in `assets/JS/content.js`, gli href nelle pagine vanno rigenerati: il test segnala il disallineamento.

## Struttura

- `index.html` e le quattro cartelle dei percorsi: contenuto completo già in HTML, indicizzabile e con canonical. Le pagine funzionano anche senza JavaScript e usano percorsi relativi, così il sito si apre anche dalla sottocartella GitHub Pages (`/vinciconcorsi/`).
- `assets/CSS/style.css`: direzione grafica, componenti, responsive, movimento.
- `assets/JS/content.js`: numero WhatsApp, messaggi delle azioni e mappa del selettore (`routerKey`). Il testo pubblicato vive nelle pagine HTML.
- `assets/JS/site.js`: miglioramento progressivo — menu mobile accessibile, scorrimento fluido (Lenis), ingresso delle sezioni (GSAP, con fallback CSS), rigenerazione dei link WhatsApp dai contenuti.
- `assets/JS/reviews.js`: carosello orizzontale delle recensioni, lettura completa in una finestra per i testi tagliati e modulo pubblico senza account (nome, cognome, stelle, testo e fino a tre foto).
- Pagine dei corpi: hero, materiali, gruppo, video/social e contatto finale. Il blocco canali riusa il componente della homepage; i contenuti specifici del corpo sono gli unici a variare.
- `functions/`: Cloudflare Pages Functions. Invio e lettura delle recensioni (`/api/reviews`), foto (`/api/photos/:id`), moderazione con password (`/api/admin/*`), notifica e approvazione da Telegram (`/api/telegram/webhook`).
- `schema.sql`: tabelle D1 delle recensioni (testo, valutazione da 1 a 5, stato) e delle foto.
- `wrangler.toml`: binding D1 e R2 per lo sviluppo e il deploy.
- `recensioni-admin/index.html` + `assets/JS/admin.js`: pagina `noindex` protetta da password per approvare, rifiutare o eliminare le recensioni.
- `privacy/index.html`: informativa sulle recensioni, collegata dal footer e dal form. Spiega che cosa viene pubblicato con l'invio anonimo, dove restano i dati e come chiedere la rimozione.
- `assets/JS/whatsapp.mjs`: validazione del numero e codifica sicura del messaggio.
- `assets/img/logo.svg`: segnaposto del logo usato in header e footer; va sostituito con il file definitivo (quadrato, sfondo trasparente).
- `assets/fonts/`: Bricolage Grotesque, Instrument Sans e Instrument Serif (sole varianti latine, licenza SIL Open Font License), serviti localmente.
- `assets/vendor/`: Lenis 1.3.27 (MIT) e GSAP 3.15.1 (licenza Standard «No Charge»), copie locali senza CDN; versioni, fonti e licenze in `NOTICE.md`.
- `tests/`: test delle funzioni di contatto e dei contenuti pubblicati.

## Direzione grafica

- Avorio luminoso `#fffdf8`, blu navy `#0d2350`, rosso acceso `#e2231a` usato con parsimonia, verde riservato alle azioni WhatsApp `#0a7f45`.
- Bricolage Grotesque per titoli e interfaccia, Instrument Sans per il testo, Instrument Serif corsivo per poche parole editoriali.
- Apertura asimmetrica: a destra il video di presentazione in una cornice telefono (tasto play ed etichetta), sotto la fascia dei fatti essenziali; i quattro percorsi numerati stanno nella sezione Percorsi, che segue il selettore WhatsApp.
- Navigazione senza numeri: le cifre restano solo nella sezione Percorsi e nelle voci della community; le voci della nav hanno filetto rosso sulla voce attiva; nel menu mobile ogni voce porta una freccia e la CTA WhatsApp è a tutta larghezza.
- Sezione Video: quattro schede verticali in fila, sotto le quali testo e canali si dividono la riga. Sotto i 960px le schede passano a due colonne e testo e canali tornano in colonna; il testo va su due colonne da 760 a 1150px. Le schede non superano la larghezza nativa del filmato più stretto, per non ingrandirlo.
- Sezione Recensioni, sotto i Video: riepilogo con media, stelle e numero delle recensioni verificate, poi una griglia di schede a tre colonne sopra 1100 px, due fino a 719, una sul telefono. Schede della stessa altezza: il testo oltre sette righe si taglia e «Leggi tutto» apre la recensione intera in una finestra, con stelle e foto quando ci sono. Niente carosello né autoplay. Le testimonianze firmate restano senza stelle ed etichettate come tali; le recensioni Google mostrano nome, stelle, percorso, data e fino a tre foto. Il form è in linea sotto la griglia: accesso con Google, valutazione 1–5, testo 40–700, percorso, foto, consenso e anteprima della scheda. La media considera solo le recensioni approvate con stelle e compare quando ce n'è almeno una.
- Header a piena opacità: il contenuto che scorre sotto non si intravede.
- Intestazioni di sezione: etichetta, titolo e testo in colonna, mai affiancati; etichetta centrata sulla prima riga del titolo. Distanze prese dalla scala `--space-1`…`--space-7` in `style.css`, anche nelle griglie di sezione e nel footer; nessun testo sotto 0.74 rem.
- Numerazione delle sezioni, filetti sottili, intestazioni editoriali, lista percorsi a righe invece di riquadri uguali, una sola sezione scura di forte impatto e una chiusura blu con filetto tricolore sopra il footer.
- Titoli display in peso 800, spaziatura stretta.
- Conversione: barra WhatsApp fissa su mobile, selettore percorso/necessità in homepage, FAQ su prezzo e tempi, passi d'acquisto in tre tempi.
- Movimento breve e intenzionale, annullato con `prefers-reduced-motion`; nessun carosello e nessun movimento continuo nelle recensioni; nessun player finto, nessun cursore personalizzato.

## Regole editoriali

- Le pagine pubbliche sono indicizzabili (`index, follow`) con canonical, dati strutturati, `robots.txt` e `sitemap.xml`; resta `noindex` la sola moderazione. Nessun analytics, pixel, checkout o misurazione.
- Nessun prezzo è pubblicato: prezzi e disponibilità si concordano su WhatsApp.
- Le recensioni riportano citazioni reali, con nome ed esito quando il candidato sceglie di renderli pubblici (per esempio «Mariateresa Rocchetto, idonea alla commissione»). Data di nascita e indirizzo PEC restano fuori dal sito. Ogni esito è accompagnato dalla nota che nessun risultato è garantito: niente percentuali, promesse o verdetti esibiti come garanzia.
- Le recensioni inviate dal pubblico richiedono l'accesso con Google e restano in attesa finché non vengono approvate. Google verifica l'identità dell'account, non che la persona abbia seguito il percorso: la dicitura «Verificata con Google» non va letta come «cliente verificato». L'email non viene pubblicata né salvata nella banca dati; del profilo restano nome, identificativo Google e foto se allegata. Le foto sono ridimensionate nel browser e i dati EXIF non vengono inviati. L'invito a scrivere sta nel riepilogo della sezione; il form in linea mostra la valutazione scelta e un'anteprima della scheda (testo, nome e percorso) prima dell'invio, ed è più compatto sul telefono.
- Il numero di telefono non è mostrato come testo: ogni contatto passa dal pulsante WhatsApp.
- Quattro manuali confermati, uno per corpo (Carabinieri, Polizia di Stato, Guardia di Finanza, Polizia Penitenziaria), con le copertine reali dell'edizione novembre 2026 in `assets/img/manuali/`. Prezzo e disponibilità restano su WhatsApp.
- Cinque video locali, senza embed di terzi: la presentazione in apertura e, nella sezione Video, «Test e colloquio», «I sei criteri del perito», «Preparazione e perito» e «Analisi individuale». I canali social reali sono collegati, i contenuti riservati non sono pubblicati.
- I gruppi sono quattro, uno per corpo; restano community di Vinciconcorsi, non canali ufficiali dei Corpi. L'ingresso è su richiesta e approvato dal preparatore.
- Le copertine dei manuali sono quelle fornite dal cliente per l'edizione novembre 2026, non proposte grafiche.

## Recensioni e moderazione

Il modulo delle recensioni non richiede account: chi scrive inserisce nome, cognome, valutazione, testo e fino a tre foto. L'invio resta in attesa e nessuno lo vede finché non viene approvato.

1. Applica lo schema al database remoto, la prima volta: `npm run db:remote`.
2. Nel progetto Pages, in **Settings → Variables and Secrets**, imposta:
   - `SESSION_SECRET` (segreto, genera con `openssl rand -hex 32`)
   - `ADMIN_PASSWORD` (segreto: la password dell'area di moderazione)
   - `APP_ORIGIN` (`https://vinciconcorsi.com`)
   - facoltativi: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`
3. Apri `https://vinciconcorsi.com/recensioni-admin/`, inserisci la password e approva o rifiuta.
4. Una recensione approvata compare nel carosello della homepage al caricamento successivo; le foto diventano pubbliche solo dopo l'approvazione. Una rifiutata o eliminata non è più visibile.

### Approvazione da Telegram (facoltativa)

Le nuove recensioni possono arrivare su un bot Telegram privato con i pulsanti **Approva** e **Rifiuta**. Senza le tre variabili il bot resta spento: la moderazione resta in `recensioni-admin/`.

1. Su Telegram apri **@BotFather**, invia `/newbot`, scegli nome e username (deve finire con `bot`) e conserva il token.
2. Apri il bot e premi **Start**, poi leggi il chat ID da `https://api.telegram.org/bot<token>/getUpdates` (campo `message.chat.id`).
3. Aggiungi al progetto Pages `TELEGRAM_BOT_TOKEN` (segreto), `TELEGRAM_CHAT_ID` (uno o più ID separati da virgola) e `TELEGRAM_WEBHOOK_SECRET` (segreto), poi fai un deploy.
4. Registra il webhook:

   ```sh
   TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... \
   APP_ORIGIN=https://vinciconcorsi.com npm run telegram:webhook
   ```

5. Invia una recensione di prova: al bot arrivano nome, voto, estratto e link all'area riservata, con i due pulsanti. Le foto non passano da Telegram.

## Indicizzazione

Le pagine pubbliche sono `index, follow`, con canonical, dati strutturati, `robots.txt` e `sitemap.xml`. La pagina di moderazione resta `noindex`. Dopo il deploy, invia la sitemap in Google Search Console e verifica il dominio.

## Prima della pubblicazione

Confermare i link ai video, i tempi di consegna e aggiornamento, i dati dell'attività e le informative, il dominio e l'hosting. Verificare con un messaggio di prova il numero WhatsApp e i profili social. Le pagine pubbliche sono già indicizzabili dal 2 dicembre 2026; restano da confermare i contenuti elencati qui sopra.

La pagina `privacy/` descrive dati pubblicati, conservazione e rimozione, ma i dati legali del titolare (denominazione, sede, partita IVA o codice fiscale, email o PEC) sono ancora segnaposto: vanno inseriti prima di raccogliere recensioni reali. Il consenso è già raccolto nel form, ma non sostituisce l'informativa completa.
