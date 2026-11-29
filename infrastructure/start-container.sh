#!/bin/sh
set -eu
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${PAYMENT_PUBLIC_KEY:?PAYMENT_PUBLIC_KEY is required}"
: "${PAYMENT_PRIVATE_KEY:?PAYMENT_PRIVATE_KEY is required}"
: "${PAYMENT_INTEGRITY_SECRET:?PAYMENT_INTEGRITY_SECRET is required}"
if [ "${PAYMENT_API_BASE_URL:-}" != 'https://api-sandbox.co.uat.wompi.dev/v1' ]; then
  echo 'Only the assigned Sandbox is allowed' >&2; exit 1
fi
case "$PAYMENT_PUBLIC_KEY" in pub_stagtest_?*) ;; *) exit 1;; esac
case "$PAYMENT_PRIVATE_KEY" in prv_stagtest_?*) ;; *) exit 1;; esac
case "$PAYMENT_INTEGRITY_SECRET" in stagtest_integrity_?*) ;; *) exit 1;; esac
npm run db:migrate
npm run db:seed
exec node dist/main.js
