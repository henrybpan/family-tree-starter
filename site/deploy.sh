#!/bin/sh
# Build the site and publish it to your own Vercel account.
set -e
cd "$(dirname "$0")"
python3 ../build.py
npx -y vercel@latest deploy --prod
