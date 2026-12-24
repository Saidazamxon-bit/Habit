#!/usr/bin/env bash
# Server (PHP + MySQL) versiyasi. Hostingga yuklashga tayyor papka va zip yaratadi:
#   release/public_html/    -> hostingdagi public_html ichiga
#   release/habit-backend/  -> public_html YONIGA (undan tashqariga)
set -euo pipefail
cd "$(dirname "$0")/.."

(cd frontend && npm ci --no-audit --no-fund && VITE_BACKEND=true npm run build)

rm -rf release && mkdir -p release/public_html/api release/habit-backend
cp -R frontend/dist/. release/public_html/
cp backend/api/index.php release/public_html/api/index.php
for d in api config controllers services models database cron notifications; do
  cp -R "backend/$d" release/habit-backend/
done
rm release/habit-backend/api/index.php
cp backend/bootstrap.php backend/.htaccess backend/.env.example release/habit-backend/
cp docs/ORNATISH.md release/
(cd release && rm -f ../habit-release.zip && zip -qr ../habit-release.zip .)
echo "Tayyor: habit-release.zip"
