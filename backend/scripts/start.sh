#!/usr/bin/env bash
set -e

cd /var/www/html

PORT="${PORT:-80}"
sed -ri "s/Listen 80/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/:80>/:${PORT}>/" /etc/apache2/sites-available/000-default.conf

if [ ! -f .env ]; then
    cp .env.example .env
fi

# Render's generated secrets are bare base64; Laravel wants the prefix.
if [ -n "$APP_KEY" ] && [ "${#APP_KEY}" -eq 44 ]; then
    export APP_KEY="base64:$APP_KEY"
fi

php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link || true

# Seeding runs as root and the private disk creates 0700 folders, so hand
# storage back to Apache's user or product files look missing to downloads.
chown -R www-data:www-data storage bootstrap/cache

# Notifications, emails, exam boards and AI (scripts/worker.sh).
su www-data -s /bin/bash -c 'bash scripts/worker.sh default' &
su www-data -s /bin/bash -c 'bash scripts/worker.sh slow' &

exec apache2-foreground
