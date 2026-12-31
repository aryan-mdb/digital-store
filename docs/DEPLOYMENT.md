# Deployment

## Testing server (Render)

`render.yaml` creates three things of its own: `studyhub-mdb` (site), `studyhub-mdb-api` (API) and `studyhub-mdb-db` (PostgreSQL).

1. Open https://dashboard.render.com/blueprint/new and pick the `digital-store` repository.
2. Set **Branch** to `studyhub`, then choose **Apply**.
3. When both services are live, open `studyhub-mdb-api` → **Environment** to read the generated admin, student and teacher passwords.

If Render adds letters to a name because it is taken, update `APP_URL`, `FRONTEND_URL` and `VITE_API_URL` to the real addresses and redeploy both services.

Limits of the free plan: the API sleeps when idle, so the first visit is slow. The database is deleted some weeks after it is created; check the date in the dashboard. Uploaded files live on a temporary disk. Files up to 8 MB are also kept in the database and come back after a restart; larger files are lost.

## Migrations

The container runs `migrate --force` and `db:seed --force` at every start. Both are safe to repeat: starter content is created once, and later admin edits are kept. AB Study Hub migrations only add tables and columns. Back up before migrating a database that has real data.

## Production

Not done yet, and needs the owner's approval. Before it:

- a new, empty database, not the ghee store's
- `APP_ENV=production`, `APP_DEBUG=false`, a new `APP_KEY`, HTTPS
- all `DEMO_*` values removed
- working email, or nobody can reset a forgotten password
- the new address added to the Google client ([setup](GOOGLE_LOGIN.md))
- the [security checklist](SECURITY.md)

## Payments (Razorpay)

1. Start with **test mode** keys. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
2. In Razorpay, add a webhook to `https://<api>/api/payments/razorpay/webhook` for the `payment.captured` event, and put its secret in `RAZORPAY_WEBHOOK_SECRET`.
3. Buy something, refund it from Admin → Orders, and confirm both in the Razorpay dashboard.
4. Move to live keys only after KYC is approved.

The amount always comes from the server. A payment counts only after its signature or webhook is verified.

## Storage

Paid files are on the private `local` disk (`storage/app/private`) and are served only through the API after an access check. For production use a server with a persistent disk. Object storage (S3) is not wired up yet.

## AI

There is no AI feature yet, so no key is needed.

## Backups

Nothing is automatic yet. Take a daily database dump and a copy of `storage/app/private`, keep both on another machine, and practise a restore:

```bash
pg_dump "$DATABASE_URL" -Fc -f studyhub-$(date +%F).dump
pg_restore --clean --if-exists -d "$DATABASE_URL" studyhub-YYYY-MM-DD.dump
```

`APP_KEY` must be kept with the backup. Razorpay keys saved from the admin panel cannot be read without it.

## Monitoring

- `GET /up` returns 200 when the app is running. Point an uptime monitor at it.
- Errors go to the server log (`LOG_CHANNEL=stderr` on Render).
- Watch for repeated 502 responses from `/api/payments/razorpay/*`: the gateway is unreachable or refusing the keys.
