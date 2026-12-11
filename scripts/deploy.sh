#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/.deploy"

: "${CLOUDFLARE_ACCOUNT_ID:?esporta CLOUDFLARE_ACCOUNT_ID prima del deploy}"

rm -rf "$OUT"
mkdir -p "$OUT"

# Il caricamento diretto di Pages non applica .assetsignore: si pubblica solo
# ciò che deve essere raggiungibile dal sito.
rsync -a "$ROOT/" "$OUT/" \
  --exclude '.git' \
  --exclude '.github' \
  --exclude '.gitignore' \
  --exclude '.deploy' \
  --exclude '_site' \
  --exclude '.preview-shots' \
  --exclude '.cloud-attachments' \
  --exclude 'tests' \
  --exclude 'scripts' \
  --exclude 'node_modules' \
  --exclude '.wrangler' \
  --exclude '.dev.vars' \
  --exclude '.dev.vars.*' \
  --exclude 'schema.sql' \
  --exclude 'wrangler.toml' \
  --exclude 'package.json' \
  --exclude 'package-lock.json' \
  --exclude 'README.md' \
  --exclude 'CLAUDE.md' \
  --exclude 'AGENTS.md' \
  --exclude '.agents' \
  --exclude '.claude' \
  --exclude 'skills-lock.json' \
  --exclude 'NOTICE.md' \
  --exclude 'LICENSE-lenis.txt' \
  --exclude '.assetsignore' \
  --exclude '/admin-*.png' \
  --exclude '/carosello-*.png' \
  --exclude '/preview-*.png' \
  --exclude '/production-*.png'

cd "$OUT"
exec npx --prefix "$ROOT" wrangler pages deploy . \
  --project-name=vinciconcorsi --branch=main --commit-dirty=true "$@"
