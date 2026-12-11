/* Area riservata: login, elenco video, caricamento. Nessuna credenziale qui. */

const SECTIONS = [
  { id: "carabinieri", label: "Carabinieri", icon: "shield" },
  { id: "polizia-di-stato", label: "Polizia di Stato", icon: "users" },
  { id: "guardia-di-finanza", label: "Guardia di Finanza", icon: "chart" },
  { id: "polizia-penitenziaria", label: "Polizia Penitenziaria", icon: "key" },
  { id: "generali", label: "Video generici", icon: "play" },
];

const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const ICONS = {
  shield: "M10 2.4 16.4 4.6v5.1c0 3.6-2.6 6.4-6.4 7.9-3.8-1.5-6.4-4.3-6.4-7.9V4.6z",
  users: "M7.4 9.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2zM12.9 9a2.2 2.2 0 1 0 0-4.4M2.6 16.2c0-2.6 2.2-4.2 4.8-4.2s4.8 1.6 4.8 4.2M13 11.9c2.3.2 4.2 1.7 4.2 4.3",
  chart: "M4 16V9m5 7V4m5 12v-5",
  key: "M12.8 7.2a3.4 3.4 0 1 1-4.8 0 3.4 3.4 0 0 1 4.8 0zM8 12l-5 5v1.5H5L6.5 17",
  play: "M7.5 4.5 15 10l-7.5 5.5z",
};

const state = { user: "", videos: [], file: null, poster: null, section: "carabinieri" };

const $ = (selector, root = document) => root.querySelector(selector);
const views = {
  access: $('[data-view="access"]'),
  panel: $('[data-view="panel"]'),
  upload: $('[data-view="upload"]'),
};

const loginForm = $("[data-login-form]");
const loginStatus = $("[data-login-status]");
const uploadForm = $("[data-upload-form]");
const uploadStatus = $("[data-upload-status]");
const fileStatus = $("[data-file-status]");
const previewVideo = $("[data-preview]");
const previewTag = $("[data-preview-tag]");
const previewCaption = $("[data-preview-caption]");
const sectionSelect = $("[data-section]");
const titleInput = $("[data-title]");
const titleCount = $("[data-title-count]");

let previewUrl = "";

function setStatus(node, message, tone = "") {
  node.textContent = message;
  if (tone) node.dataset.tone = tone;
  else delete node.dataset.tone;
}

function show(view) {
  for (const [name, node] of Object.entries(views)) node.hidden = name !== view;
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

async function api(path, options = {}) {
  const response = await fetch(path, { credentials: "same-origin", ...options });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

function capitalize(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("it-IT", { day: "numeric", month: "long" }) +
    ", " + date.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

function icon(name, size = 16) {
  const path = ICONS[name] || ICONS.play;
  return `<svg viewBox="0 0 20 20" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/* ---------- Sessione ---------- */

async function enter(user) {
  state.user = user;
  const name = capitalize(user);
  $("[data-user-name]").textContent = name;
  $("[data-user-first]").textContent = name;
  $("[data-avatar]").textContent = name.charAt(0).toUpperCase();
  show("panel");
  await loadVideos();
}

function showAccess() {
  state.user = "";
  state.videos = [];
  state.file = null;
  state.poster = null;
  loginForm.reset();
  setStatus(loginStatus, "");
  show("access");
  $("[data-user-name]").textContent = "";
}

async function loadVideos() {
  const { response, data } = await api("../api/admin/videos");
  if (response.status === 401) {
    showAccess();
    setStatus(loginStatus, "La sessione è scaduta. Accedi di nuovo.", "error");
    return;
  }
  if (!response.ok) {
    setStatus($("[data-upload-status]"), data.message || "Elenco non disponibile.", "error");
    return;
  }
  state.videos = data.videos || [];
  renderSections();
  renderVideos();
}

/* ---------- Dashboard ---------- */

function renderSections() {
  const list = $("[data-sections]");
  list.innerHTML = "";

  for (const section of SECTIONS) {
    const items = state.videos.filter((video) => video.section === section.id);
    const last = items[0];
    const item = document.createElement("li");
    item.className = "section-card";
    item.innerHTML = `
      <div class="section-head">
        <span class="section-icon">${icon(section.icon, 18)}</span>
        <span class="section-count">${items.length} ${items.length === 1 ? "video" : "video"}</span>
      </div>
      <div>
        <h3 class="section-name">${section.label}</h3>
        <p class="section-meta">${last ? `Ultimo video: ${formatDate(last.createdAt)}` : "Nessun video"}</p>
      </div>
    `;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-secondary";
    button.textContent = "+ Aggiungi video";
    button.addEventListener("click", () => openUpload(section.id));
    item.append(button);
    list.append(item);
  }
}

function renderVideos() {
  const list = $("[data-video-list]");
  const empty = $("[data-empty]");
  list.innerHTML = "";
  empty.hidden = state.videos.length > 0;

  for (const video of state.videos) {
    const item = document.createElement("li");
    item.className = "video-row";

    const thumb = document.createElement(video.posterUrl ? "img" : "span");
    thumb.className = "video-thumb";
    if (video.posterUrl) {
      thumb.src = video.posterUrl;
      thumb.alt = "";
      thumb.loading = "lazy";
    }

    const info = document.createElement("div");
    info.className = "video-info";
    const title = document.createElement("span");
    title.className = "video-title";
    title.textContent = video.title;
    const meta = document.createElement("span");
    meta.className = "video-meta";
    meta.textContent = `${video.sectionLabel} · ${formatDate(video.createdAt)}`;
    info.append(title, meta);

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "Pubblicato";

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-ghost video-delete";
    remove.textContent = "Elimina";
    remove.addEventListener("click", () => deleteVideo(video));

    item.append(thumb, info, badge, remove);
    list.append(item);
  }
}

async function deleteVideo(video) {
  const ok = window.confirm(`Eliminare «${video.title}»? Il video sparisce anche dal sito.`);
  if (!ok) return;

  const { response, data } = await api(
    `../api/admin/videos?id=${encodeURIComponent(video.id)}`,
    { method: "DELETE" },
  );
  if (!response.ok) {
    window.alert(data.message || "Eliminazione non riuscita.");
    return;
  }
  await loadVideos();
}

/* ---------- Caricamento ---------- */

function openUpload(sectionId) {
  state.file = null;
  state.poster = null;
  uploadForm.reset();
  sectionSelect.value = sectionId || "carabinieri";
  updateSectionCopy();
  resetPreview();
  setStatus(fileStatus, "");
  setStatus(uploadStatus, "");
  titleCount.textContent = "0/180";
  show("upload");
  $("[data-file]").focus();
}

function updateSectionCopy() {
  const section = SECTIONS.find((entry) => entry.id === sectionSelect.value);
  const label = section ? section.label : "Carabinieri";
  $("[data-upload-title]").textContent = `Vuoi inserire un nuovo video nella sezione ${label}?`;
  const count = state.videos.filter((video) => video.section === sectionSelect.value).length;
  $("[data-upload-sub]").textContent =
    `Stai lavorando su: ${label} · ${count} ${count === 1 ? "video" : "video"} nel carosello`;
  previewTag.textContent = label;
}

function resetPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = "";
  previewVideo.removeAttribute("src");
  previewVideo.classList.remove("is-ready");
  previewVideo.load();
  previewCaption.textContent = "Il titolo che scrivi compare qui sotto il video.";
}

function acceptFile(file) {
  if (!file) return;
  if (file.size > MAX_VIDEO_BYTES) {
    state.file = null;
    setStatus(
      fileStatus,
      `Il file pesa ${(file.size / 1024 / 1024).toFixed(1)} MB. Il limite è 25 MB: comprimilo e riprova.`,
      "error",
    );
    return;
  }
  state.file = file;
  setStatus(fileStatus, `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB`, "ok");
  resetPreview();
  previewUrl = URL.createObjectURL(file);
  previewVideo.src = previewUrl;
  previewVideo.classList.add("is-ready");
  previewVideo.load();
  capturePoster(file);
}

/** Primo fotogramma come poster del carosello. Se fallisce, il poster resta vuoto. */
async function capturePoster(file) {
  try {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = URL.createObjectURL(file);

    await new Promise((resolve) => {
      video.onloadedmetadata = resolve;
      video.onerror = resolve;
      setTimeout(resolve, 3000);
    });

    const duration = Number.isFinite(video.duration) ? video.duration : 1;
    video.currentTime = Math.min(1, duration / 2);

    await new Promise((resolve) => {
      video.onseeked = resolve;
      setTimeout(resolve, 1500);
    });

    if (!video.videoWidth) {
      state.poster = null;
      return;
    }

    const width = 480;
    const height = Math.round((video.videoHeight / video.videoWidth) * width);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(video, 0, 0, width, height);
    state.poster = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72));
  } catch {
    state.poster = null;
  }
}

/* ---------- Eventi ---------- */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector("button[type=submit]");
  const user = loginForm.elements.user.value.trim();
  const password = loginForm.elements.password.value;

  button.disabled = true;
  setStatus(loginStatus, "Accesso in corso…");

  const { response, data } = await api("../api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ user, password }),
  });

  button.disabled = false;

  if (!response.ok) {
    setStatus(loginStatus, data.message || "Accesso non riuscito.", "error");
    return;
  }

  loginForm.reset();
  setStatus(loginStatus, "");
  await enter(data.user);
});

for (const button of document.querySelectorAll("[data-logout]")) {
  button.addEventListener("click", async () => {
    await api("../api/admin/logout", { method: "POST" });
    showAccess();
  });
}

$("[data-back]").addEventListener("click", () => show("panel"));
$("[data-cancel]").addEventListener("click", () => show("panel"));

sectionSelect.addEventListener("change", updateSectionCopy);

titleInput.addEventListener("input", () => {
  const length = titleInput.value.length;
  titleCount.textContent = `${length}/180`;
  previewCaption.textContent = titleInput.value.trim() ||
    "Il titolo che scrivi compare qui sotto il video.";
});

const fileInput = $("[data-file]");
fileInput.addEventListener("change", () => acceptFile(fileInput.files?.[0]));

const drop = $("[data-drop]");
for (const type of ["dragover", "dragenter"]) {
  drop.addEventListener(type, (event) => {
    event.preventDefault();
    drop.classList.add("is-over");
  });
}
for (const type of ["dragleave", "drop"]) {
  drop.addEventListener(type, (event) => {
    event.preventDefault();
    drop.classList.remove("is-over");
  });
}
drop.addEventListener("drop", (event) => {
  const file = event.dataTransfer?.files?.[0];
  if (file) acceptFile(file);
});

uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!state.file) {
    setStatus(uploadStatus, "Scegli prima il file video.", "error");
    fileInput.focus();
    return;
  }
  if (titleInput.value.trim().length < 3) {
    setStatus(uploadStatus, "Scrivi un titolo di almeno 3 caratteri.", "error");
    titleInput.focus();
    return;
  }

  const button = uploadForm.querySelector("button[type=submit]");
  button.disabled = true;
  setStatus(uploadStatus, "Caricamento in corso…");

  const body = new FormData();
  body.append("video", state.file);
  if (state.poster) body.append("poster", state.poster, "poster.jpg");
  body.append("title", titleInput.value.trim());
  body.append("section", sectionSelect.value);
  body.append("description", uploadForm.elements.description.value.trim());

  const { response, data } = await api("../api/admin/videos", {
    method: "POST",
    body,
  });

  button.disabled = false;

  if (!response.ok) {
    setStatus(uploadStatus, data.message || "Caricamento non riuscito.", "error");
    return;
  }

  state.file = null;
  state.poster = null;
  show("panel");
  await loadVideos();
});

/* ---------- Avvio ---------- */

(async function start() {
  const { response, data } = await api("../api/admin/login");
  if (response.ok && data.user) {
    await enter(data.user);
  } else {
    show("access");
  }
})();
