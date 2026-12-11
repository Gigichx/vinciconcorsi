# ConcorsiMind

Anteprima in italiano con homepage e quattro percorsi dedicati a Carabinieri, Polizia di Stato, Guardia di Finanza e Polizia Penitenziaria. Il sito resta statico — HTML, CSS e JavaScript, nessun framework e nessuna build — con un'eccezione: le recensioni usano Cloudflare Pages Functions, un database D1 e un bucket R2.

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

### Sito completo, con recensioni

Serve Node e una volta sola `npm install`; poi:

```sh
cp .dev.vars.example .dev.vars   # inserisci SESSION_SECRET, ADMIN_USER e ADMIN_PASSWORD
npm run db:local                 # crea le tabelle D1 locali
npm run dev                      # http://localhost:8788
```

Il server è Wrangler: serve il sito con le Functions, il database, l'archivio foto e i video locali. `.dev.vars` non si committa e contiene `SESSION_SECRET` (il salt delle impronte), `ADMIN_USER` e `ADMIN_PASSWORD` per l'area riservata.

Per fermare il server: `Ctrl+C`.

## Deploy

### Automatico

Ogni push su `main` avvia `.github/workflows/deploy-cloudflare.yml`: esegue i test e pubblica con lo stesso `scripts/deploy.sh` del deploy manuale. Il workflow carica il bundle delle Functions e usa il progetto Pages esistente, quindi i binding D1 (`DB`) e R2 (`FILES`) restano quelli già configurati.

Serve una volta sola il secret `CLOUDFLARE_API_TOKEN` nelle impostazioni GitHub del repository, con permesso **Account → Cloudflare Pages → Edit** per l'account del progetto. L'account ID è già nel workflow; si può sovrascrivere con la variabile `CLOUDFLARE_ACCOUNT_ID`. Finché il token manca, il job si ferma prima del deploy con un errore esplicito.

### Manuale

```sh
export CLOUDFLARE_ACCOUNT_ID=3eb6edfefd7821715fb6dd9c8b3af582
npm run deploy
```

Lo script copia in `.deploy/` solo ciò che va pubblicato — niente test, configurazioni o segreti — e carica quel contenuto sul progetto Pages `vinciconcorsi`, ramo `main`.

### Anteprima GitHub Pages

Il workflow `.github/workflows/pages.yml` pubblica l'anteprima `https://gigichx.github.io/vinciconcorsi/` senza Jekyll né Docker. Copia in `_site/` solo gli asset del sito: test, Functions, configurazioni e segreti restano fuori.

## Controlli

```sh
node --input-type=module --check < assets/JS/content.js
node --input-type=module --check < assets/JS/site.js
node --test tests/*.test.mjs
```

I test verificano la validazione del numero WhatsApp, la coerenza tra ogni pulsante WhatsApp (`data-wa`) e il relativo `href` statico, l'indicizzazione delle pagine pubbliche (canonical, dati strutturati, `robots.txt` e `sitemap.xml`), il modulo pubblico delle recensioni e l'assenza di prezzi o link vuoti. Controllano anche che ogni pagina abbia un solo `h1`, un `main`, lo skip link e nessun `id` duplicato. Se cambi i messaggi in `assets/JS/content.js`, gli href nelle pagine vanno rigenerati: il test segnala il disallineamento.

## Struttura

- `index.html` e le quattro cartelle dei percorsi: contenuto completo già in HTML, indicizzabile e con canonical. Le pagine funzionano anche senza JavaScript e usano percorsi relativi, così il sito si apre anche dalla sottocartella GitHub Pages (`/vinciconcorsi/`).
- `assets/CSS/style.css`: direzione grafica, componenti, responsive, movimento.
- `assets/JS/content.js`: numero WhatsApp, messaggi delle azioni e mappa del selettore (`routerKey`). Il testo pubblicato vive nelle pagine HTML.
- `assets/JS/site.js`: miglioramento progressivo — menu mobile accessibile, scorrimento fluido (Lenis), ingresso delle sezioni (GSAP, con fallback CSS), rigenerazione dei link WhatsApp dai contenuti.
- `assets/JS/reviews.js`: carosello orizzontale delle recensioni e modulo pubblico senza account (nome, cognome, stelle, testo e fino a tre foto); la card nuova entra subito dopo l'invio.
- Pagine dei corpi: hero, materiali, gruppo, video/social e contatto finale. Il blocco canali riusa il componente della homepage; i contenuti specifici del corpo sono gli unici a variare.
- `functions/`: Cloudflare Pages Functions. Invio e lettura delle recensioni (`/api/reviews`), foto (`/api/photos/:id`), area riservata (`/api/admin/*`), video pubblicati (`/api/videos`, `/api/videos/:id`) e risposta 404 per gli endpoint rimossi (`/api/*`).
- `admin/`: area riservata con accesso, dashboard delle cinque sezioni e caricamento video fino a 25 MB, con anteprima 9:16. `noindex` e chiusa in `robots.txt`. I video caricati entrano nel carosello della sezione scelta: oggi è collegata la pagina Carabinieri.
- `schema.sql`: tabelle D1 delle recensioni (testo, valutazione da 1 a 5, stato sempre `approved`) e delle foto.
- `wrangler.toml`: binding D1 e R2 per lo sviluppo e il deploy.
- `privacy/index.html`: informativa sulle recensioni, collegata dal footer e dal form. Spiega che cosa viene pubblicato con l'invio anonimo, dove restano i dati e come chiedere la rimozione.
- `assets/JS/whatsapp.mjs`: validazione del numero e codifica sicura del messaggio.
- `assets/img/logo.svg`: segnaposto del logo usato in header e footer; va sostituito con il file definitivo (quadrato, sfondo trasparente).
- `assets/fonts/`: Bricolage Grotesque, Instrument Sans e Instrument Serif (sole varianti latine, licenza SIL Open Font License), serviti localmente.
- `assets/vendor/`: Lenis 1.3.27 (MIT) e GSAP 3.15.1 (licenza Standard «No Charge»), copie locali senza CDN; versioni, fonti e licenze in `NOTICE.md`.
- `tests/`: test delle funzioni di contatto e dei contenuti pubblicati.
- `404.html` e `_redirects`: pagina di errore e 404 per le rotte rimosse.

## Direzione grafica

- Avorio luminoso `#fffdf8`, blu navy `#0d2350`, rosso acceso `#e2231a` usato con parsimonia, verde riservato alle azioni WhatsApp `#0a7f45`.
- Bricolage Grotesque per titoli e interfaccia, Instrument Sans per il testo, Instrument Serif corsivo per poche parole editoriali.
- Apertura asimmetrica: a destra il video di presentazione in una cornice telefono (tasto play ed etichetta), sotto la fascia dei fatti essenziali; i quattro percorsi numerati stanno nella sezione Percorsi, che segue il selettore WhatsApp.
- Navigazione senza numeri: le cifre restano solo nella sezione Percorsi e nelle voci della community; le voci della nav hanno filetto rosso sulla voce attiva; nel menu mobile ogni voce porta una freccia e la CTA WhatsApp è a tutta larghezza.
- Sezione Video: carosello a schede con frecce e swipe, quattro video visibili sul desktop, due sotto i 1024px e una quasi intera sul telefono; niente autoplay. Sotto le schede testo e canali si dividono la riga.
- Sezione Recensioni, sotto i Video: carosello orizzontale a schede con frecce e swipe, senza autoplay. Le testimonianze firmate restano senza stelle; le recensioni inviate dal modulo mostrano nome, stelle, data e fino a tre foto. Il form è in linea: nome, cognome, valutazione 1–5, testo 40–700, foto, consenso e anteprima. La recensione compare subito nel carosello.
- Header a piena opacità: il contenuto che scorre sotto non si intravede.
- Intestazioni di sezione: etichetta, titolo e testo in colonna, mai affiancati; etichetta centrata sulla prima riga del titolo. Distanze prese dalla scala `--space-1`…`--space-7` in `style.css`, anche nelle griglie di sezione e nel footer; nessun testo sotto 0.74 rem.
- Numerazione delle sezioni, filetti sottili, intestazioni editoriali, lista percorsi a righe invece di riquadri uguali, una sola sezione scura di forte impatto e una chiusura blu con filetto tricolore sopra il footer.
- Titoli display in peso 800, spaziatura stretta.
- Conversione: barra WhatsApp fissa su mobile, selettore percorso/necessità in homepage, FAQ su prezzo e tempi, passi d'acquisto in tre tempi.
- Movimento breve e intenzionale, annullato con `prefers-reduced-motion`; nessun carosello e nessun movimento continuo nelle recensioni; nessun player finto, nessun cursore personalizzato.

## Regole editoriali

- Le pagine pubbliche sono indicizzabili (`index, follow`) con canonical, dati strutturati, `robots.txt` e `sitemap.xml`; la privacy resta `noindex, follow`. Nessun analytics, pixel, checkout o misurazione.
- Nessun prezzo è pubblicato: prezzi e disponibilità si concordano su WhatsApp.
- Le recensioni riportano citazioni reali, con nome ed esito quando il candidato sceglie di renderli pubblici (per esempio «Mariateresa Rocchetto, idonea alla commissione»). Data di nascita e indirizzo PEC restano fuori dal sito. Ogni esito è accompagnato dalla nota che nessun risultato è garantito: niente percentuali, promesse o verdetti esibiti come garanzia.
- Le recensioni inviate dal pubblico non richiedono account e sono pubbliche appena inviate: non esiste approvazione. Il modulo raccoglie nome, cognome, valutazione, testo e fino a tre foto; le foto sono ridimensionate nel browser e i dati EXIF non partono. Per limitare gli abusi c'è un campo esca e un massimo di tre invii al giorno per impronta di rete (non l'IP). Le recensioni si rimuovono su richiesta o d'ufficio.
- Il numero di telefono non è mostrato come testo: ogni contatto passa dal pulsante WhatsApp.
- Quattro manuali confermati, uno per corpo (Carabinieri, Polizia di Stato, Guardia di Finanza, Polizia Penitenziaria), con le copertine reali dell'edizione novembre 2026 in `assets/img/manuali/`. Prezzo e disponibilità restano su WhatsApp.
- Video locali, senza embed di terzi: la presentazione in apertura; nove schede nella home; dodici in Carabinieri (incluso il video sulla professione militare); otto in Polizia di Stato; sei in Guardia di Finanza; nessun video dedicato in Polizia Penitenziaria. I canali social reali sono collegati, i contenuti riservati non sono pubblicati.
- I gruppi sono quattro, uno per corpo; restano community di ConcorsiMind, non canali ufficiali dei Corpi. L'ingresso è su richiesta e approvato dal preparatore.
- Le copertine dei manuali sono quelle fornite dal cliente per l'edizione novembre 2026, non proposte grafiche.

## Recensioni

Il modulo non richiede account: chi scrive inserisce nome, cognome, valutazione, testo e fino a tre foto. La recensione è pubblica appena inviata: non c'è approvazione e non c'è coda di moderazione. L'area riservata serve solo ai video, non alle recensioni.

- Testi in D1, foto in R2; le foto sono pubbliche insieme alla recensione.
- Limite tecnico: tre invii nelle 24 ore per impronta di rete, più un campo esca antispam.
- Le recensioni si rimuovono su richiesta via WhatsApp o d'ufficio.
- Variabili del progetto Pages: `SESSION_SECRET` (segreto) e `APP_ORIGIN`; database e bucket sono già collegati.
- La privacy descrive il trattamento; la sezione sul titolare è stata rimossa su richiesta del cliente.

## Indicizzazione

Le pagine pubbliche sono `index, follow`, con canonical, dati strutturati, `robots.txt` e `sitemap.xml`; la privacy resta `noindex, follow`. Le rotte rimosse rispondono 404 tramite `_redirects` e `404.html`. Dopo il deploy invia la sitemap in Google Search Console e verifica il dominio.

## Prima della pubblicazione

Confermare i link ai video, i tempi di consegna e aggiornamento, i dati dell'attività e le informative, il dominio e l'hosting. Verificare con un messaggio di prova il numero WhatsApp e i profili social. Le pagine pubbliche sono già indicizzabili dal 2 dicembre 2026; restano da confermare i contenuti elencati qui sopra.

La pagina `privacy/` descrive dati pubblicati, conservazione e rimozione, ma i dati legali del titolare (denominazione, sede, partita IVA o codice fiscale, email o PEC) sono ancora segnaposto: vanno inseriti prima di raccogliere recensioni reali. Il consenso è già raccolto nel form, ma non sostituisce l'informativa completa.
