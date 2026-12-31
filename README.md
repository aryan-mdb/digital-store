# AB Study Hub

Exam preparation site: notes marketplace, reader, timed mock tests, doubts, study groups and chat.
It lives on the `studyhub` branch. `main` is a separate ghee store; never merge one into the other.

- `backend/`: Laravel 12 API (PHP 8.3, Sanctum tokens; MySQL, PostgreSQL or SQLite)
- `frontend/`: React 19, Vite, Tailwind 4
- [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md): what works, what does not, what is next
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): servers, payments, storage, backups, monitoring
- [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md): for the people running the site
- [docs/SECURITY.md](docs/SECURITY.md): checklist before going live

## Run it locally

Use a **new, empty database**. If you also work on the ghee store, do not point AB Study Hub at its database.

```bash
cd backend
composer install
cp .env.example .env          # then set DB_*, ADMIN_EMAIL, ADMIN_PASSWORD
php artisan key:generate
php artisan migrate --seed    # tables, sample notes, tests and communities
php artisan serve             # http://localhost:8000

cd ../frontend
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:8000/api
npm run dev                   # http://localhost:5173
```

Students sign up with an email and password. No code is needed.

## Test

```bash
cd backend && php artisan test     # in-memory SQLite, no real gateway calls
cd frontend && npm run build && npm run lint
```

## Environment

| Variable | Needed for |
| --- | --- |
| `APP_KEY`, `APP_URL`, `FRONTEND_URL` | Always. `FRONTEND_URL` is the only site allowed to call the API. |
| `DB_*` | Always |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin. Reset to these values on every seed. |
| `MAIL_*` | Email. A Brevo key in the admin settings works too, and is needed on Render's free plan. |
| `ANTHROPIC_API_KEY` | Optional: lets the AI studio write by itself. Can be entered in the admin panel instead ([guide](docs/UPDATES_NOTIFICATIONS_AI.md)). |
| `GOOGLE_CLIENT_ID` | "Continue with Google" ([setup](docs/GOOGLE_LOGIN.md)) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Card and UPI payments. Hidden at checkout until set. |
| `DEMO_USER_*`, `DEMO_TEACHER_*` | Demo logins, testing servers only |

Secrets belong in the server's environment. Anything starting with `VITE_` is public.

## Where things are

- Routes: `backend/routes/api.php` (store) and `backend/routes/study.php` (study features)
- Who can open a product: `app/Services/Product/ProductAccess.php`
- Test timing and marking: `app/Services/Study/ExamEngine.php`
- Permissions: `app/Support/Permissions.php`, enforced by the `permission:` middleware
- Languages: `frontend/src/i18n/translations.js` (English text is the key)
