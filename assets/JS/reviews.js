/**
 * Recensioni: griglia di schede con voto medio, lettura integrale e invio
 * verificato con Google. Senza JavaScript restano le testimonianze già
 * nell'HTML; il modulo è un miglioramento progressivo.
 */

const API = {
  reviews: "api/reviews",
  session: "api/auth/session",
  login: "api/auth/google/start",
  logout: "api/auth/logout",
  photo: (id) => `api/photos/${encodeURIComponent(id)}`,
};

const MIN_BODY = 40;
const MAX_BODY = 700;
const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_RATING = 5;

function initials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  return parts.map((part) => part[0]).join("").toUpperCase() || "·";
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("it-IT", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatRating(value) {
  return String(value).replace(".", ",");
}

function fillStars(container, value) {
  const rounded = Math.round(value);
  container.replaceChildren();
  for (let i = 1; i <= MAX_RATING; i += 1) {
    const star = document.createElement("span");
    star.textContent = "★";
    if (i > rounded) star.className = "is-off";
    container.append(star);
  }
}

function ratedStars(value) {
  const row = document.createElement("p");
  row.className = "review-stars";
  fillStars(row, value);
  row.setAttribute("role", "img");
  row.setAttribute("aria-label", `${formatRating(value)} stelle su 5`);
  return row;
}

export async function setupReviews() {
  const section = document.querySelector("[data-reviews]");
  if (!section) return;

  const grid = section.querySelector("[data-reviews-grid]");
  const summary = section.querySelector("[data-reviews-summary]");
  const score = section.querySelector("[data-reviews-score]");
  const average = section.querySelector("[data-reviews-average]");
  const summaryStars = section.querySelector("[data-reviews-stars]");
  const summaryCount = section.querySelector("[data-reviews-count]");

  /* ---------- Lettura completa ---------- */

  const reader = section.querySelector("[data-review-reader]");
  const readerName = reader?.querySelector("[data-reader-name]");
  const readerMeta = reader?.querySelector("[data-reader-meta]");
  const readerQuote = reader?.querySelector("[data-reader-quote]");
  const readerStars = reader?.querySelector("[data-reader-stars]");
  const readerPhotos = reader?.querySelector("[data-reader-photos]");

  function openReader(card, quote) {
    if (!reader) return;

    if (readerName) {
      readerName.textContent =
        card.querySelector(".review-name")?.textContent?.trim() || "Recensione";
    }

    if (readerMeta) {
      const role = card.querySelector(".review-role")?.textContent?.trim() || "";
      const date = card.querySelector(".review-date")?.textContent?.trim() || "";
      readerMeta.textContent = [role, date].filter(Boolean).join(" · ");
    }

    if (readerQuote) {
      readerQuote.replaceChildren();
      const paragraph = document.createElement("p");
      paragraph.textContent = quote.textContent.trim();
      readerQuote.append(paragraph);
    }

    const stars = card.querySelector(".review-stars");
    if (readerStars) {
      readerStars.replaceChildren();
      if (stars) {
        for (const star of stars.children) {
          readerStars.append(star.cloneNode(true));
        }
        readerStars.setAttribute(
          "aria-label",
          stars.getAttribute("aria-label") || "Valutazione in stelle",
        );
        readerStars.setAttribute("role", "img");
        readerStars.hidden = false;
      } else {
        readerStars.removeAttribute("aria-label");
        readerStars.removeAttribute("role");
        readerStars.hidden = true;
      }
    }

    const photos = card.querySelector(".review-photos");
    if (readerPhotos) {
      readerPhotos.replaceChildren();
      if (photos) {
        for (const photo of photos.children) {
          readerPhotos.append(photo.cloneNode(true));
        }
        readerPhotos.dataset.count = photos.dataset.count || "";
        readerPhotos.hidden = false;
      } else {
        readerPhotos.hidden = true;
      }
    }

    if (!reader.open) reader.showModal();
    document.documentElement.classList.add("is-reading-review");
  }

  if (reader) {
    reader.addEventListener("close", () => {
      document.documentElement.classList.remove("is-reading-review");
    });
    reader.addEventListener("click", (event) => {
      if (event.target === reader) reader.close();
    });
    reader
      .querySelector("[data-reader-close]")
      ?.addEventListener("click", () => reader.close());
  }

  /* Con `-webkit-line-clamp` scrollHeight resta quello del blocco tagliato:
     per sapere se il testo è più lungo si toglie il taglio per un istante. */
  function isTruncated(quote) {
    const clamped = quote.clientHeight;
    const inline = quote.style.cssText;
    quote.style.webkitLineClamp = "unset";
    quote.style.display = "block";
    quote.style.overflow = "visible";
    const full = quote.scrollHeight;
    quote.style.cssText = inline;
    return full > clamped + 1;
  }

  function syncCard(card) {
    const quote = card.querySelector(".review-quote p");
    if (!quote || !quote.clientHeight) return;

    const truncated = isTruncated(quote);
    const button = card.querySelector("[data-review-more]");

    if (!truncated) {
      button?.remove();
      return;
    }
    if (button) return;

    const more = document.createElement("button");
    more.type = "button";
    more.className = "review-more";
    more.dataset.reviewMore = "";
    more.textContent = "Leggi tutto";
    more.addEventListener("click", () => openReader(card, quote));
    card.querySelector(".review-quote")?.after(more);
  }

  function syncCards() {
    for (const card of section.querySelectorAll(".review-card")) syncCard(card);
  }

  /* ---------- Recensioni pubbliche ---------- */

  function cardFor(review) {
    const item = document.createElement("li");
    const card = document.createElement("article");
    card.className = "review-card";
    card.dataset.reviewId = review.id;

    const head = document.createElement("div");
    head.className = "review-card-head";

    const avatar = document.createElement("span");
    avatar.className = "review-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = initials(review.name);

    const identity = document.createElement("div");
    identity.className = "review-identity";

    const name = document.createElement("p");
    name.className = "review-name";
    name.textContent = review.name;

    const badge = document.createElement("span");
    badge.className = "review-badge";
    badge.textContent = "Verificata con Google";

    identity.append(name, badge);
    head.append(avatar, identity);
    card.append(head);

    if (Number.isInteger(review.rating) && review.rating >= 1) {
      card.append(ratedStars(review.rating));
    }

    const mark = document.createElement("span");
    mark.className = "review-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "“";

    const quote = document.createElement("blockquote");
    quote.className = "review-quote";
    const paragraph = document.createElement("p");
    paragraph.textContent = review.body;
    quote.append(paragraph);
    card.append(mark, quote);

    if (review.photos?.length) {
      const photos = document.createElement("div");
      photos.className = "review-photos";
      photos.dataset.count = String(Math.min(review.photos.length, MAX_PHOTOS));

      review.photos.slice(0, MAX_PHOTOS).forEach((photo, i) => {
        const link = document.createElement("a");
        link.href = API.photo(photo.id);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", `Apri la foto ${i + 1} di ${review.name}`);
        const img = document.createElement("img");
        img.src = API.photo(photo.id);
        img.alt = `Foto ${i + 1} di ${review.name}`;
        img.loading = "lazy";
        img.decoding = "async";
        link.append(img);
        photos.append(link);
      });
      card.append(photos);
    }

    const meta = document.createElement("div");
    meta.className = "review-meta";

    const role = document.createElement("span");
    role.className = "review-role";
    role.textContent = review.percorso
      ? `${review.percorso} · Recensione Google`
      : "Recensione Google";

    const date = document.createElement("time");
    date.className = "review-date";
    date.dateTime = review.createdAt || "";
    date.textContent = formatDate(review.createdAt);

    meta.append(role, date);
    card.append(meta);

    item.append(card);
    return item;
  }

  function renderSummary(reviews) {
    const rated = reviews.filter(
      (review) =>
        Number.isInteger(review.rating) &&
        review.rating >= 1 &&
        review.rating <= MAX_RATING,
    );

    if (!rated.length) {
      if (score) score.hidden = true;
      return;
    }

    const media =
      rated.reduce((total, review) => total + review.rating, 0) / rated.length;
    if (score) score.hidden = false;
    if (summary) summary.classList.add("has-score");
    if (average) average.textContent = media.toFixed(1).replace(".", ",");
    if (summaryStars) fillStars(summaryStars, media);
    if (summaryCount) {
      const totale = reviews.length;
      summaryCount.textContent = `${totale} ${
        totale === 1 ? "recensione verificata" : "recensioni verificate"
      } con Google`;
    }
  }

  async function loadFeed() {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch(API.reviews, {
        headers: { accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data.reviews) ? data.reviews : [];
    } catch {
      return [];
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* ---------- Modulo in linea ---------- */

  const panel = section.querySelector("[data-review-form-panel]");
  const gate = panel?.querySelector("[data-review-gate]");
  const form = panel?.querySelector("[data-review-form-el]");
  const success = panel?.querySelector("[data-review-success]");
  const successNote = panel?.querySelector("[data-review-success-note]");
  const loginLink = panel?.querySelector("[data-review-login]");
  const logoutButton = panel?.querySelector("[data-review-logout]");
  const status = panel?.querySelector("[data-review-status]");
  const userLabel = panel?.querySelector("[data-review-user]");
  const photoInput = panel?.querySelector("[data-review-photos]");
  const photoList = panel?.querySelector("[data-review-photo-list]");
  const bodyField = panel?.querySelector("[name=body]");
  const submit = form?.querySelector("[type=submit]");
  const pathField = form?.querySelector("[name=percorso]");
  const counter = panel?.querySelector("[data-review-counter]");
  const previewQuote = panel?.querySelector("[data-preview-quote]");
  const previewName = panel?.querySelector("[data-preview-name]");
  const previewRole = panel?.querySelector("[data-preview-role]");
  const previewAvatar = panel?.querySelector("[data-preview-avatar]");
  const previewStars = panel?.querySelector("[data-preview-stars]");
  const picker = panel?.querySelector("[data-review-rating]");
  const ratingButtons = picker ? [...picker.querySelectorAll("[data-rating]")] : [];

  let session = null;
  let sessionLoaded = false;
  let photos = [];
  let sending = false;
  let rating = 0;

  function paintRating(upTo = rating) {
    for (const button of ratingButtons) {
      const value = Number(button.dataset.rating);
      button.classList.toggle("is-on", value <= upTo);
      button.setAttribute("aria-checked", String(value === rating));
    }
    if (previewStars) fillStars(previewStars, upTo);
  }

  function setRating(value) {
    rating = value;
    paintRating();
    updatePreview();
  }

  if (picker) {
    for (const button of ratingButtons) {
      button.addEventListener("click", () =>
        setRating(Number(button.dataset.rating)),
      );
      button.addEventListener("mouseenter", () =>
        paintRating(Number(button.dataset.rating)),
      );
    }
    picker.addEventListener("mouseleave", () => paintRating());
    picker.addEventListener("keydown", (event) => {
      const step =
        event.key === "ArrowRight" || event.key === "ArrowUp"
          ? 1
          : event.key === "ArrowLeft" || event.key === "ArrowDown"
            ? -1
            : 0;
      if (!step) return;
      event.preventDefault();
      const next = Math.min(MAX_RATING, Math.max(1, (rating || 1) + step));
      setRating(next);
      ratingButtons[next - 1]?.focus();
    });
  }

  function updatePreview() {
    const text = bodyField ? bodyField.value.trim() : "";
    if (previewQuote) {
      previewQuote.textContent =
        text || "Il testo della recensione comparirà qui mentre scrivi.";
      previewQuote.classList.toggle("is-empty", !text);
    }
    if (previewName) previewName.textContent = session?.name || "Il tuo nome";
    if (previewAvatar) {
      previewAvatar.textContent = session ? initials(session.name) : "·";
    }
    if (previewRole) {
      const percorso = pathField?.value || "";
      previewRole.textContent = percorso
        ? `${percorso} · Recensione Google`
        : "Recensione Google";
    }
    if (previewStars) fillStars(previewStars, rating);
  }

  function showGate(message) {
    if (gate) gate.hidden = false;
    if (form) form.hidden = true;
    if (success) success.hidden = true;
    if (successNote) {
      successNote.textContent = "";
      successNote.hidden = true;
    }
    if (status) status.textContent = message || "";
  }

  function showForm(user) {
    session = user;
    if (gate) gate.hidden = true;
    if (form) form.hidden = false;
    if (success) success.hidden = true;
    if (userLabel) userLabel.textContent = user.name || "il tuo account Google";
    updatePreview();
  }

  async function syncSession(force = false) {
    if (sessionLoaded && !force) {
      if (session) showForm(session);
      else showGate("");
      return;
    }
    sessionLoaded = true;
    try {
      const response = await fetch(API.session, {
        headers: { accept: "application/json" },
      });
      const data = response.ok ? await response.json() : { user: null };
      session = data.user || null;
    } catch {
      session = null;
    }
    if (session) showForm(session);
    else showGate("");
  }

  function openPanel(message = "") {
    if (!panel) return;
    panel.hidden = false;
    section.classList.add("is-writing");
    panel.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
    syncSession(true).then(() => {
      if (message && status) status.textContent = message;
      if (session && bodyField) bodyField.focus({ preventScroll: true });
    });
  }

  function closePanel() {
    if (!panel) return;
    panel.hidden = true;
    section.classList.remove("is-writing");
  }

  for (const button of section.querySelectorAll("[data-review-write]")) {
    button.addEventListener("click", () => openPanel(""));
  }
  for (const button of section.querySelectorAll("[data-review-form-close]")) {
    button.addEventListener("click", closePanel);
  }

  const loginNext = `${window.location.pathname}?recensione=login#recensioni`;
  if (loginLink) {
    loginLink.href = `${API.login}?next=${encodeURIComponent(loginNext)}`;
  }

  const params = new URLSearchParams(window.location.search);
  const outcome = params.get("recensione");
  if (outcome) {
    const messages = {
      annullato: "Accesso annullato: puoi riprovare quando vuoi.",
      errore: "Accesso non riuscito. Riprova tra poco.",
    };
    window.history.replaceState(
      {},
      "",
      window.location.pathname + window.location.hash,
    );
    window.setTimeout(() => openPanel(messages[outcome] || ""), 400);
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      await fetch(API.logout, { method: "POST" }).catch(() => {});
      session = null;
      sessionLoaded = false;
      showGate("");
      syncSession();
    });
  }

  function preparePhoto(file) {
    return createImageBitmap(file).then((bitmap) => {
      const max = 1600;
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close?.();

      return new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) reject(new Error("resize"));
            else resolve(new File([blob], "foto.jpg", { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.82,
        );
      });
    });
  }

  function renderPhotos() {
    if (!photoList) return;
    photoList.replaceChildren();
    photos.forEach((photo, i) => {
      const item = document.createElement("div");
      item.className = "review-photo-preview";
      const img = document.createElement("img");
      img.src = URL.createObjectURL(photo);
      img.alt = `Foto ${i + 1} da pubblicare`;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Rimuovi la foto ${i + 1}`);
      remove.addEventListener("click", () => {
        URL.revokeObjectURL(img.src);
        photos.splice(i, 1);
        renderPhotos();
      });
      item.append(img, remove);
      photoList.append(item);
    });
  }

  if (photoInput) {
    photoInput.addEventListener("change", async () => {
      if (status) status.textContent = "";
      const chosen = [...photoInput.files];
      photoInput.value = "";

      for (const file of chosen) {
        if (photos.length >= MAX_PHOTOS) {
          if (status) {
            status.textContent = `Puoi allegare al massimo ${MAX_PHOTOS} foto.`;
          }
          break;
        }
        if (file.size > MAX_PHOTO_BYTES) {
          if (status) status.textContent = "Ogni foto deve pesare al massimo 5 MB.";
          continue;
        }
        try {
          photos.push(await preparePhoto(file));
        } catch {
          if (status) {
            status.textContent = "Una foto non è leggibile: usa JPEG, PNG o WebP.";
          }
        }
      }
      renderPhotos();
    });
  }

  if (bodyField) {
    bodyField.addEventListener("input", () => {
      if (counter) counter.textContent = `${bodyField.value.length} / ${MAX_BODY}`;
      updatePreview();
    });
  }

  if (pathField) pathField.addEventListener("change", updatePreview);

  if (form) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (sending) return;

      const body = bodyField ? bodyField.value.trim() : "";
      if (!rating) {
        if (status) status.textContent = "Scegli quante stelle dare al percorso.";
        return;
      }
      if (body.length < MIN_BODY) {
        if (status) {
          status.textContent = `Racconta l'esperienza in almeno ${MIN_BODY} caratteri.`;
        }
        return;
      }

      sending = true;
      if (submit) submit.disabled = true;
      if (status) status.textContent = "Invio in corso…";

      const data = new FormData();
      data.set("body", body);
      data.set("percorso", pathField?.value || "");
      data.set("rating", String(rating));
      data.set("consent", form.elements.consent?.checked ? "true" : "false");
      photos.forEach((photo) => data.append("photos", photo, "foto.jpg"));

      try {
        const response = await fetch(API.reviews, { method: "POST", body: data });
        const payload = await response.json().catch(() => ({}));

        if (response.status === 201) {
          form.hidden = true;
          if (success) success.hidden = false;
          if (successNote) {
            successNote.textContent = payload.warning || "";
            successNote.hidden = !payload.warning;
          }
          if (status) status.textContent = "";
          form.reset();
          photos = [];
          rating = 0;
          renderPhotos();
          if (counter) counter.textContent = `0 / ${MAX_BODY}`;
          paintRating();
          updatePreview();
        } else if (response.status === 401) {
          session = null;
          sessionLoaded = false;
          showGate("La sessione è scaduta: accedi di nuovo con Google.");
        } else if (status) {
          status.textContent =
            payload.message || "Invio non riuscito. Riprova tra poco.";
        }
      } catch {
        if (status) status.textContent = "Connessione assente: riprova tra poco.";
      } finally {
        sending = false;
        if (submit) submit.disabled = false;
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panel && !panel.hidden) closePanel();
  });

  /* ---------- Avvio ---------- */

  const approved = await loadFeed();
  renderSummary(approved);

  if (approved.length && grid) {
    const fragment = document.createDocumentFragment();
    for (const review of approved) fragment.append(cardFor(review));
    grid.prepend(fragment);
  }

  window.requestAnimationFrame(syncCards);
  document.fonts?.ready.then(syncCards).catch(() => {});

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(syncCards, 150);
  });
}
