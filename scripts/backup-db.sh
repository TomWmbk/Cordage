#!/bin/sh
# Sauvegarde cohérente de la base SQLite de production, à lancer sur le VPS (cron).
# Usage : scripts/backup-db.sh [dossier de destination, défaut ~/cordage-backups]
set -eu

cd "$(dirname "$0")/.."
destination="${1:-$HOME/cordage-backups}"
keep_days="${KEEP_DAYS:-30}"
name="cordage-$(date +%Y-%m-%d-%H%M).db"
compose="docker compose -f docker-compose.prod.yml"

mkdir -p "$destination"

# VACUUM INTO produit une copie cohérente même pendant que l'application écrit.
$compose exec -T app sh -c "rm -f /tmp/$name && echo \"VACUUM INTO '/tmp/$name';\" | npx prisma db execute --stdin --url \"\$DATABASE_URL\""
$compose cp "app:/tmp/$name" "$destination/$name"
$compose exec -T app rm -f "/tmp/$name"

gzip -f "$destination/$name"
find "$destination" -name 'cordage-*.db.gz' -mtime +"$keep_days" -delete

echo "Sauvegarde : $destination/$name.gz"
