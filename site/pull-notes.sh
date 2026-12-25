#!/bin/sh
# Copy every family comment and photo to ../notes, then print what is new since last time.
set -e
cd "$(dirname "$0")"
npx -y vercel@latest env pull .env.notes --environment production --yes >/dev/null 2>&1
trap 'rm -f .env.notes' EXIT
node --env-file=.env.notes pull-notes.mjs "$@"
