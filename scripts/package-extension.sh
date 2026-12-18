#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${ROOT_DIR}/dist"
VERSION="${1:-dev}"

mkdir -p "${DIST_DIR}"

# Instala pelo lockfile da workspace para herdar os overrides de segurança da raiz.
cd "${ROOT_DIR}"
pnpm install --frozen-lockfile
pnpm --filter ./apps/extension run build

cd "${ROOT_DIR}/apps/extension"
zip -r "${DIST_DIR}/bunkerpass-extension-${VERSION}.zip" manifest.json src > /dev/null
node scripts/build-firefox.mjs > /dev/null
(cd dist/firefox && zip -r "${DIST_DIR}/bunkerpass-firefox-${VERSION}.zip" . > /dev/null)
node scripts/build-edge.mjs > /dev/null
(cd dist/edge && zip -r "${DIST_DIR}/bunkerpass-edge-${VERSION}.zip" . > /dev/null)

echo "Extension packed at dist/bunkerpass-extension-${VERSION}.zip, dist/bunkerpass-firefox-${VERSION}.zip and dist/bunkerpass-edge-${VERSION}.zip"
