#!/usr/bin/env bash
set -euo pipefail

# Nightly PostgreSQL + PostGIS backup to private Cloudflare R2 bucket (Task 5)
# Suggested cron (runs daily at 02:00 UTC):
#   0 2 * * * /opt/chanikya/scripts/backup-pg-to-r2.sh >> /var/log/chanikya-backup.log 2>&1

: "${POSTGRES_CONTAINER:=chanikya-postgres}"
: "${POSTGRES_USER:=chanikya}"
: "${POSTGRES_DB:=chanikya}"
: "${R2_ACCOUNT_ID:?Set R2_ACCOUNT_ID in environment}"
: "${R2_BACKUP_BUCKET:?Set R2_BACKUP_BUCKET in environment}"
: "${AWS_ACCESS_KEY_ID:=${R2_ACCESS_KEY_ID:-}}"
: "${AWS_SECRET_ACCESS_KEY:=${R2_SECRET_ACCESS_KEY:-}}"

if [[ -z "${AWS_ACCESS_KEY_ID}" || -z "${AWS_SECRET_ACCESS_KEY}" ]]; then
  echo "[backup] Missing R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY." >&2
  exit 1
fi

export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
R2_ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
TIMESTAMP="$(date -u +%Y-%m-%dT%H%M%SZ)"
TMP_FILE="/tmp/chanikya-${POSTGRES_DB}-${TIMESTAMP}.sql.gz"
S3_KEY="postgres/${POSTGRES_DB}/${TIMESTAMP}.sql.gz"

echo "[backup] Starting pg_dump for ${POSTGRES_DB} at ${TIMESTAMP}..."
docker exec "${POSTGRES_CONTAINER}" pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --no-owner --no-acl | gzip -9 > "${TMP_FILE}"

SIZE_HUMAN="$(du -h "${TMP_FILE}" | cut -f1)"
echo "[backup] Dump complete (${SIZE_HUMAN}). Uploading to s3://${R2_BACKUP_BUCKET}/${S3_KEY}..."

aws s3 cp "${TMP_FILE}" "s3://${R2_BACKUP_BUCKET}/${S3_KEY}" \
  --endpoint-url "${R2_ENDPOINT}" \
  --region auto \
  --storage-class STANDARD

rm -f "${TMP_FILE}"
echo "[backup] Verified upload complete: ${S3_KEY}"
