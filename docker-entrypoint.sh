#!/bin/sh
set -e

echo "[entrypoint] Applying database migrations..."
npx prisma migrate deploy

if [ -n "$BOOTSTRAP_ADMIN_EMAIL" ] && [ -n "$BOOTSTRAP_ADMIN_PASSWORD" ]; then
  echo "[entrypoint] Seeding bootstrap admin..."
  npx tsx prisma/seed.ts || echo "[entrypoint] Seed skipped/failed (admin may already exist)."
fi

exec "$@"
