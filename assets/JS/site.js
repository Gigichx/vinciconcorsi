import { routerKey, waMessages, whatsappNumber } from "./content.js?v=20261124-3";
import { createWhatsAppUrl } from "./whatsapp.mjs";
import { setupReviews } from "./reviews.js?v=20261202-2";

const root = document.documentElement;
const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Gli href WhatsApp esistono già nell'HTML e funzionano senza JavaScript.
 * Qui vengono rigenerati dai contenuti, così numero e messaggi restano in un
 * unico posto.
 */
function setWhatsAppLink(link, key) {
  const message = waMessages[key];
  if (!message) return;
  const url = createWhatsAppUrl(whatsappNumber, message);
  if (url) link.href = url;
}

function hydrateWhatsAppLinks() {
  for (const link of document.querySelectorAll("[data-wa]")) {
    setWhatsAppLink(link, link.dataset.wa);
  }
}

/** Menu mobile: apre, chiude con Escape o al clic su una voce, ripristina il focus. */
function setupMenu() {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.getElementById("site-nav");
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  };
  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";

  toggle.addEventListener("click", () => setOpen(!isOpen()));

  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !isOpen()) return;
    setOpen(false);
    toggle.focus();
  });

  // Stesso breakpoint del CSS: tornando al layout desktop il pannello si chiude.
  window
    .matchMedia("(min-width: 961px)")
    .addEventListener("change", (event) => {
      if (event.matches) setOpen(false);
    });
}

/**
 * Video di presentazione: il tasto sopra il poster avvia la riproduzione.
 * Senza JavaScript il video resta utilizzabile con i comandi nativi.
 */
function setupHeroVideo() {
  const video = document.querySelector("[data-hero-video]");
  const play = document.querySelector("[data-hero-play]");
  if (!video || !play) return;

  play.addEventListener("click", () => {
    play.hidden = true;
    video.play();
  });
}

/**
 * Segna nella navigazione la sezione che si sta leggendo. Solo homepage:
 * nelle pagine dei corpi le voci puntano alle sezioni della homepage.
 */
function setupNavCurrent() {
  const links = [...document.querySelectorAll('.site-nav-list a[href^="#"]')];
  if (!links.length || !("IntersectionObserver" in window)) return;

  const bySection = new Map();
  for (const link of links) {
    const section = document.querySelector(link.getAttribute("href"));
    if (section) bySection.set(section, link);
  }
  if (!bySection.size) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of bySection.values()) link.removeAttribute("aria-current");
        bySection.get(entry.target).setAttribute("aria-current", "true");
      }
    },
    { rootMargin: "-45% 0px -50% 0px" },
  );

  for (const section of bySection.keys()) observer.observe(section);
}

/**
 * Video delle schede: il tasto sopra il poster avvia la riproduzione e mette in
 * pausa gli altri video della pagina. Senza JavaScript restano i comandi nativi.
 * Gli eventi sono delegati: valgono anche per le schede aggiunte dopo, cioè per
 * i video caricati dall'area riservata.
 */
function setupVideoCards() {
  if (!document.querySelector("[data-video-play]")) return;

  const pauseOthers = (current) => {
    for (const video of document.querySelectorAll("video")) {
      if (video !== current && !video.paused) video.pause();
    }
  };

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-video-play]");
    if (!button) return;
    const video = button.closest(".video-card")?.querySelector("video");
    if (!video) return;
    pauseOthers(video);
    video.play();
  });

  document.addEventListener(
    "play",
    (event) => {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement)) return;
      pauseOthers(video);
      const button = video.closest(".video-card")?.querySelector("[data-video-play]");
      if (button) button.hidden = true;
    },
    true,
  );

  document.addEventListener(
    "pause",
    (event) => {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement)) return;
      const button = video.closest(".video-card")?.querySelector("[data-video-play]");
      if (button) button.hidden = false;
    },
    true,
  );

  document.addEventListener(
    "ended",
    (event) => {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement)) return;
      video.currentTime = 0;
      const button = video.closest(".video-card")?.querySelector("[data-video-play]");
      if (button) button.hidden = false;
    },
    true,
  );
}

/**
 * Scorrimento fluido con Lenis (MIT, copia locale in assets/vendor).
 * Lavora sullo scroll nativo, quindi ancore, sticky e tastiera restano validi.
 * Con prefers-reduced-motion, senza la libreria o senza JavaScript resta lo
 * scorrimento del browser.
 */
async function setupSmoothScroll() {
  if (prefersReducedMotion()) return;

  let Lenis;
  try {
    ({ default: Lenis } = await import("../vendor/lenis.mjs"));
  } catch {
    return;
  }

  const lenis = new Lenis({ autoRaf: true, duration: 1.05 });

  // Le ancore passano da Lenis, che rispetta lo scroll-padding-top del CSS
  // (lo scarto dell'header). Lo skip link resta al browser: deve spostare il focus.
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.classList.contains("skip-link")) return;
    const hash = link.getAttribute("href");
    const target = hash && hash.length > 1 ? document.querySelector(hash) : null;
    if (!target) return;

    event.preventDefault();
    lenis.scrollTo(target, { duration: 1.05 });
    history.replaceState(null, "", hash);
  });
}

/**
 * Ingresso delle sezioni allo scorrimento: con GSAP disponibile l'animazione è
 * una sua timeline, altrimenti valgono le transizioni CSS. Disattivabile e non
 * bloccante.
 */
function setupReveal() {
  const items = [...document.querySelectorAll(".reveal")];
  if (!items.length) return;

  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-in"));
    return;
  }

  for (const item of items) {
    const siblings = [...item.parentElement.children].filter((node) =>
      node.classList.contains("reveal"),
    );
    item.style.setProperty("--i", String(Math.min(siblings.indexOf(item), 4)));
  }

  const gsap = window.gsap;
  if (gsap) root.classList.add("gsap");

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const item = entry.target;
        observer.unobserve(item);
        if (!gsap) {
          item.classList.add("is-in");
          continue;
        }
        gsap.to(item, {
          opacity: 1,
          y: 0,
          duration: 0.7,
          ease: "expo.out",
          delay: Number(item.style.getPropertyValue("--i") || 0) * 0.07,
        });
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );

  items.forEach((item) => observer.observe(item));
  // Solo dopo aver osservato tutto: se qualcosa fallisce, il contenuto resta visibile.
  root.classList.add("motion-on");
}

/**
 * Carosello dei video: scorrimento a schede con frecce, senza autoplay.
 */
function setupVideoCarousel() {
  const grid = document.querySelector("[data-videos-grid]");
  if (!grid) return;
  const prev = document.querySelector("[data-videos-prev]");
  const next = document.querySelector("[data-videos-next]");

  const step = (direction) => {
    const card = grid.querySelector(".video-card");
    const gap = parseFloat(getComputedStyle(grid).columnGap || "0") || 0;
    const width = (card?.getBoundingClientRect().width || grid.clientWidth) + gap;
    grid.scrollBy({
      left: direction * width,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };

  const sync = () => {
    if (!prev || !next) return;
    const max = grid.scrollWidth - grid.clientWidth - 2;
    prev.disabled = grid.scrollLeft <= 2;
    next.disabled = grid.scrollLeft >= max;
  };

  prev?.addEventListener("click", () => step(-1));
  next?.addEventListener("click", () => step(1));
  grid.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", sync);
  sync();
}

/**
 * Video caricati dall'area riservata: diventano le prime schede del carosello
 * della sezione indicata in `data-videos-feed`. Senza JavaScript restano le
 * schede già nell'HTML.
 */
async function loadCarouselVideos() {
  const grid = document.querySelector("[data-videos-feed]");
  if (!grid) return;

  const feed = grid.dataset.videosFeed;
  if (!feed) return;

  let items = [];
  try {
    const response = await fetch(feed, { headers: { accept: "application/json" } });
    if (!response.ok) return;
    ({ videos: items = [] } = await response.json());
  } catch {
    return;
  }
  if (!Array.isArray(items) || !items.length) return;

  const base = feed.split("?")[0];

  for (const item of [...items].reverse()) {
    const card = document.createElement("figure");
    card.className = "video-card";

    const screen = document.createElement("div");
    screen.className = "video-card-screen";

    const video = document.createElement("video");
    video.className = "video-card-media";
    video.preload = "metadata";
    video.controls = true;
    video.playsInline = true;
    if (item.hasPoster) {
      video.poster = `${base}/${encodeURIComponent(item.id)}?poster=1`;
    }

    const source = document.createElement("source");
    source.src = `${base}/${encodeURIComponent(item.id)}`;
    source.type = "video/mp4";
    video.append(source, "Il tuo browser non riproduce questo video.");

    const button = document.createElement("button");
    button.type = "button";
    button.className = "video-card-play";
    button.setAttribute("data-video-play", "");
    button.setAttribute("aria-label", `Riproduci il video: ${item.title}`);
    button.innerHTML =
      '<svg viewBox="0 0 12 14" aria-hidden="true" focusable="false"><path d="M1 1l10 6-10 6z" fill="currentColor"/></svg>';

    screen.append(video, button);

    const caption = document.createElement("figcaption");
    caption.className = "video-card-caption";

    const title = document.createElement("span");
    title.className = "video-card-title";
    title.textContent = item.title;

    const meta = document.createElement("span");
    meta.className = "video-card-meta";
    const date = new Date(item.createdAt);
    meta.textContent = Number.isNaN(date.getTime())
      ? "Caricato dall'area riservata"
      : `Nuovo · ${date.toLocaleDateString("it-IT", { day: "numeric", month: "long" })}`;

    caption.append(title, meta);
    card.append(screen, caption);
    grid.prepend(card);
  }
}

/**
 * Selettore della homepage: due scelte e il link WhatsApp cambia messaggio.
 * Senza JavaScript il blocco resta nascosto e valgono i pulsanti statici.
 */
function setupRouter() {
  const router = document.querySelector("[data-router]");
  if (!router) return;

  const corpo = router.querySelector('[data-router="corpo"]');
  const bisogno = router.querySelector('[data-router="bisogno"]');
  const cta = router.querySelector("[data-router-cta]");
  if (!corpo || !bisogno || !cta) return;

  const update = () => {
    setWhatsAppLink(cta, routerKey(corpo.value, bisogno.value));
  };

  corpo.addEventListener("change", update);
  bisogno.addEventListener("change", update);
  update();
  router.hidden = false;
}

// Solo con lo script in esecuzione il menu diventa a scomparsa: senza
// JavaScript la navigazione resta visibile e utilizzabile.
root.classList.add("enhanced");

hydrateWhatsAppLinks();
setupMenu();
setupHeroVideo();
setupVideoCards();
setupNavCurrent();
setupRouter();
setupVideoCarousel();
loadCarouselVideos();
setupReviews();
setupReveal();
setupSmoothScroll();
