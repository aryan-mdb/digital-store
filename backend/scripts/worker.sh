#!/usr/bin/env bash
# Two of these run side by side, so a message never waits for a slow website or the AI:
#   worker.sh default   messages, notifications and email
#   worker.sh slow      exam boards and AI, and the regular checks that start them
# Each restarts every 15 minutes.
queue="${1:-default}"
while true; do
    [ "$queue" = slow ] && { php artisan study:tick || true; }
    php artisan queue:work --queue="$queue" --sleep=2 --max-time=900 --memory=160 || true
    sleep 2
done
