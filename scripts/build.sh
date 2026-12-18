#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist
mkdir -p dist/server
node scripts/bundle.mjs
cp -R drizzle dist/drizzle
