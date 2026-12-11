---
name: seo-domain-audit
description: "Controllo SEO e domini di ConcorsiMind. Usala quando cambi testi, titoli, canonical, Open Graph, dati strutturati JSON-LD, sitemap.xml, robots.txt o i redirect tra domini: verifica coerenza con APP_ORIGIN, dominio concorsimind.com, redirect 301 senza catene e pagine noindex."
---

# Controllo SEO e domini

## Quando usarla

- Cambi un titolo, una meta description o un testo visibile.
- Cambi il dominio o `APP_ORIGIN`.
- Aggiungi una pagina, una sezione o un redirect.

## Regole

1. Canonical e dominio
   - Il dominio canonico è `https://concorsimind.com`.
   - Ogni pagina pubblica ha `<link rel="canonical">` con il percorso completo, senza `www` e senza parametri.
   - `APP_ORIGIN` in produzione vale `https://concorsimind.com`. Canonical e `og:url` devono coincidere con la stessa origine.

2. Meta e Open Graph
   - `og:title`, `og:description`, `og:url`, `og:site_name` presenti e allineati al titolo della pagina.
   - Le pagine pubbliche sono `index, follow`; `privacy/` è `noindex, follow`; `admin/` è `noindex` e chiusa in `robots.txt`.

3. Dati strutturati JSON-LD
   - Home: `EducationalOrganization`, `WebSite`, `FAQPage`, con `@id` sul dominio nuovo.
   - Pagine percorso: `Service` e `BreadcrumbList`.
   - Il JSON-LD deve restare JSON valido: dopo una modifica controlla che il blocco si analizzi senza errori.
   - Non inventare valutazioni, prezzi o recensioni nei dati strutturati.

4. `sitemap.xml` e `robots.txt`
   - La sitemap elenca solo pagine pubbliche indicizzabili, con `lastmod` aggiornato alla data della modifica.
   - `robots.txt` contiene la riga `Sitemap: https://concorsimind.com/sitemap.xml`.
   - Pagina nuova → aggiungila alla sitemap; pagina rimossa → toglila e lascia il 404.

5. Redirect e domini
   - `vinciconcorsi.com` e `www.vinciconcorsi.com` reindirizzano con **301** a `https://concorsimind.com`, conservando percorso e query string.
   - `www.concorsimind.com` reindirizza con **301** alla radice, conservando percorso e query string.
   - Un solo salto: niente catene di redirect e niente rimbalzi tra domini.
   - Un redirect non deve mai puntare a una pagina che poi risponde 404.

## Controlli

- `node --test tests/*.test.mjs`: i test leggono canonical, `robots.txt` e `sitemap.xml`.
- Canonical uniforme: `grep -o 'canonical" href="[^"]*' index.html */index.html`
- Dominio vecchio assente dal testo: `grep -rn -i "vinciconcorsi" --include="*.html" .`
  Restano solo gli indirizzi social (`instagram.com/vinciconcorsi`, `tiktok.com/@vinciconcorsi`): non cambiarli finché il cliente non comunica i nuovi account.
- Redirect, con percorso e query:
  `curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" https://vinciconcorsi.com/carabinieri/?x=1`
  Deve rispondere `301 https://concorsimind.com/carabinieri/?x=1`.
- La catena completa finisce in 200: `curl -sL -o /dev/null -w "%{http_code} %{url_effective}\n" https://vinciconcorsi.com/`.

## Errori da evitare

- Canonical che punta al vecchio dominio: i risultati si spostano e il sito perde autorevolezza.
- Redirect 302 al posto di 301 su un cambio definitivo.
- Redirect che perdono la query string o la barra finale.
- `lastmod` vecchio dopo una modifica sostanziale.
- Dati strutturati con domini o nomi non aggiornati.
- Pagine in sitemap con `noindex`.
