-- Schema D1 per le recensioni pubbliche e per l'area riservata.
-- Eseguire una volta per database:
--   npm run db:local    (sviluppo, database locale di Wrangler)
--   npm run db:remote   (produzione, database Cloudflare)

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  percorso TEXT,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_reviews_status_created
  ON reviews (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_google_sub
  ON reviews (google_sub);

CREATE TABLE IF NOT EXISTS review_photos (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL,
  object_key TEXT NOT NULL,
  content_type TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_review_photos_review
  ON review_photos (review_id, position);

-- Area riservata: video caricati dal pannello.
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  section TEXT NOT NULL CHECK (section IN ('carabinieri', 'polizia-di-stato', 'guardia-di-finanza', 'polizia-penitenziaria', 'generali')),
  title TEXT NOT NULL,
  description TEXT,
  object_key TEXT NOT NULL,
  content_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  poster_key TEXT,
  poster_type TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_at TEXT NOT NULL,
  published_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_videos_section_created
  ON videos (section, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_videos_status_created
  ON videos (status, created_at DESC);

-- Tentativi di accesso: cinque errori in quindici minuti aprono un blocco.
CREATE TABLE IF NOT EXISTS login_limits (
  key TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 0,
  window_start TEXT NOT NULL,
  blocked_until TEXT,
  updated_at TEXT NOT NULL
);
