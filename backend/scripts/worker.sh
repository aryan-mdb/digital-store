#!/usr/bin/env bash
# One background worker sends notifications and emails, reads exam boards and runs the AI.
# It restarts every 15 minutes, which also starts the regular checks.
while true; do
    php artisan study:tick || true
    php artisan queue:work --queue=default,slow --sleep=3 --max-time=900 --memory=160 || true
    sleep 2
done
