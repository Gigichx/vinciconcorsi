/**
 * Recensioni: carosello orizzontale semplice, lettura integrale delle schede
 * tagliate e modulo pubblico (nome, cognome, stelle, testo, foto).
 * Senza JavaScript restano le testimonianze già nell'HTML.
 */

const API = {
  reviews: "api/reviews",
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
  row.setAttribute("aria-label", `${value} stelle su 5`);
  return row;
}

export async function setupReviews() {
  const section = document.querySelector("[data-reviews]");
  if (!section) return;

  const grid = section.querySelector("[data-reviews-grid]");
  const prev = section.querySelector("[data-reviews-prev]");
  const next = section.querySelector("[data-reviews-next]");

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

  /* ---------- Carosello ---------- */

  function step(direction) {
    if (!grid) return;
    const card = grid.querySelector(".review-card");
    const gap = parseFloat(getComputedStyle(grid).columnGap || "0") || 0;
    const width = (card?.getBoundingClientRect().width || grid.clientWidth) + gap;
    grid.scrollBy({
      left: direction * width,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  function syncArrows() {
    if (!grid || !prev || !next) return;
    const max = grid.scrollWidth - grid.clientWidth - 2;
    prev.disabled = grid.scrollLeft <= 2;
    next.disabled = grid.scrollLeft >= max;
  }

  prev?.addEventListener("click", () => step(-1));
  next?.addEventListener("click", () => step(1));
  grid?.addEventListener("scroll", syncArrows, { passive: true });
  window.addEventListener("resize", syncArrows);
  syncArrows();

  /* ---------- Schede pubbliche ---------- */

  function cardFor(review) {
    const item = document.createElement("li");
    const card = document.createElement("article");
    card.className = "review-card";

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

    identity.append(name);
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

    const date = document.createElement("time");
    date.className = "review-date";
    date.dateTime = review.createdAt || "";
    date.textContent = formatDate(review.createdAt);

    meta.append(date);
    card.append(meta);

    item.append(card);
    return item;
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

  /* ---------- Modulo pubblico ---------- */

  const panel = section.querySelector("[data-review-form-panel]");
  const form = panel?.querySelector("[data-review-form-el]");
  const success = panel?.querySelector("[data-review-success]");
  const status = panel?.querySelector("[data-review-status]");
  const photoInput = panel?.querySelector("[data-review-photos]");
  const photoList = panel?.querySelector("[data-review-photo-list]");
  const bodyField = panel?.querySelector("[name=body]");
  const submit = form?.querySelector("[type=submit]");
  const counter = panel?.querySelector("[data-review-counter]");
  const picker = panel?.querySelector("[data-review-rating]");
  const ratingButtons = picker ? [...picker.querySelectorAll("[data-rating]")] : [];
  const previewQuote = panel?.querySelector("[data-preview-quote]");
  const previewName = panel?.querySelector("[data-preview-name]");
  const previewAvatar = panel?.querySelector("[data-preview-avatar]");
  const previewStars = panel?.querySelector("[data-preview-stars]");
  const nameField = panel?.querySelector("[name=name]");
  const surnameField = panel?.querySelector("[name=surname]");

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
      const delta =
        event.key === "ArrowRight" || event.key === "ArrowUp"
          ? 1
          : event.key === "ArrowLeft" || event.key === "ArrowDown"
            ? -1
            : 0;
      if (!delta) return;
      event.preventDefault();
      const next = Math.min(MAX_RATING, Math.max(1, (rating || 1) + delta));
      setRating(next);
      ratingButtons[next - 1]?.focus();
    });
  }

  function fullName() {
    return [nameField?.value, surnameField?.value]
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(" ");
  }

  function updatePreview() {
    const text = bodyField ? bodyField.value.trim() : "";
    if (previewQuote) {
      previewQuote.textContent =
        text || "Il testo della recensione comparirà qui mentre scrivi.";
      previewQuote.classList.toggle("is-empty", !text);
    }
    if (previewName) previewName.textContent = fullName() || "Nome e cognome";
    if (previewAvatar) previewAvatar.textContent = initials(fullName());
    if (previewStars) fillStars(previewStars, rating);
  }

  function openPanel() {
    if (!panel) return;
    panel.hidden = false;
    success ? (success.hidden = true) : null;
    form ? (form.hidden = false) : null;
    if (status) status.textContent = "";
    panel.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
    nameField?.focus({ preventScroll: true });
  }

  function closePanel() {
    if (!panel) return;
    panel.hidden = true;
    for (const button of section.querySelectorAll("[data-review-write]")) {
      button.setAttribute("aria-expanded", "false");
    }
  }

  for (const button of section.querySelectorAll("[data-review-write]")) {
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => {
      button.setAttribute("aria-expanded", "true");
      openPanel();
    });
  }
  for (const button of section.querySelectorAll("[data-review-form-close]")) {
    button.addEventListener("click", closePanel);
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

  nameField?.addEventListener("input", updatePreview);
  surnameField?.addEventListener("input", updatePreview);

  if (form) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (sending) return;

      const body = bodyField ? bodyField.value.trim() : "";
      const name = String(nameField?.value || "").trim();
      const surname = String(surnameField?.value || "").trim();

      if (name.length < 2 || surname.length < 2) {
        if (status) status.textContent = "Inserisci nome e cognome.";
        return;
      }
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
      data.set("name", name);
      data.set("surname", surname);
      data.set("body", body);
      data.set("rating", String(rating));
      data.set("website", String(form.elements.website?.value || ""));
      data.set("consent", form.elements.consent?.checked ? "true" : "false");
      photos.forEach((photo) => data.append("photos", photo, "foto.jpg"));

      try {
        const response = await fetch(API.reviews, { method: "POST", body: data });
        const payload = await response.json().catch(() => ({}));

        if (response.status === 201) {
          form.hidden = true;
          if (success) success.hidden = false;
          if (status) status.textContent = "";
          if (payload.review && grid) {
            grid.prepend(cardFor(payload.review));
            syncCards();
            syncArrows();
          }
          form.reset();
          photos = [];
          rating = 0;
          renderPhotos();
          if (counter) counter.textContent = `0 / ${MAX_BODY}`;
          paintRating();
          updatePreview();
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
  if (approved.length && grid) {
    const fragment = document.createDocumentFragment();
    for (const review of approved) fragment.append(cardFor(review));
    grid.prepend(fragment);
  }

  window.requestAnimationFrame(syncCards);
  window.requestAnimationFrame(syncArrows);
  document.fonts?.ready.then(syncCards).catch(() => {});
  document.fonts?.ready.then(syncArrows).catch(() => {});

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      syncCards();
      syncArrows();
    }, 150);
  });
}
