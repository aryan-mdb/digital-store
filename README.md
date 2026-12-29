# StudyHub

Exam preparation site: notes marketplace, reader, timed mock tests, doubts, study groups and chat.
It lives on the `studyhub` branch. `main` is a separate ghee store; never merge one into the other.

- `backend/`: Laravel 12 API (PHP 8.3, Sanctum tokens; MySQL, PostgreSQL or SQLite)
- `frontend/`: React 19, Vite, Tailwind 4
- [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md): what works, what does not, what is next
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): servers, payments, storage, backups, monitoring
- [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md): for the people running the site
- [docs/SECURITY.md](docs/SECURITY.md): checklist before going live

## Run it locally

Use a **new, empty database**. If you also work on the ghee store, do not point StudyHub at its database.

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

Set `OTP_SHOW_SIGNUP_CODE=true` locally to see the sign-up code on screen instead of sending it.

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
| `MAIL_*` | Email codes, for sign-up and password reset |
| `MSG91_AUTH_KEY`, `MSG91_FLOW_ID` | SMS codes ([setup](backend/OTP_SETUP.md)) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Card and UPI payments. Hidden at checkout until set. |
| `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET` | Crypto payments. Hidden until set. |
| `DEMO_USER_*`, `DEMO_TEACHER_*` | Demo logins, testing servers only |
| `OTP_SHOW_SIGNUP_CODE` | Testing servers only |

Secrets belong in the server's environment. Anything starting with `VITE_` is public.

## Where things are

- Routes: `backend/routes/api.php` (store) and `backend/routes/study.php` (study features)
- Who can open a product: `app/Services/Product/ProductAccess.php`
- Test timing and marking: `app/Services/Study/ExamEngine.php`
- Permissions: `app/Support/Permissions.php`, enforced by the `permission:` middleware
- Languages: `frontend/src/i18n/translations.js` (English text is the key)
