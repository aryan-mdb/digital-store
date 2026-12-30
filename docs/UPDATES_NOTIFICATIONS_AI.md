# Live updates, notifications, email and AI

## What runs without you

- The websites of PSSSB, PPSC, SSC, UPSC, PSEB, CBSE, NEET and JEE Main are read about every 2 hours. New items appear on the home page and under **Exam updates**.
- A new answer key, result, admit card or exam date is also sent as a notification.
- **Not working from Render yet: PSSSB, PPSC and SSC.** Checked on 30 December 2026: they answer from a connection in India, but connections from Render's Singapore server time out. The other five work. These three need the checks to run from a server in India.
- Only titles, dates and links are kept. The PDFs stay on the board's website.

## Keep the free server awake

Render's free server sleeps after about 15 minutes without a visitor. Nothing is checked or sent while it sleeps. It catches up on the next visit.

To check boards even when nobody visits, make a free job at [cron-job.org](https://cron-job.org) that opens `https://studyhub-mdb-api.onrender.com/up` every 2 hours. The free plan has 750 server hours a month for all your services together, so do not keep it awake all day. A paid Render plan does not sleep.

## Notifications on phones and computers

Each person presses **Turn on** once on each device, on the home page or under Notifications. It works in Chrome, Edge, Firefox and Safari.

On an iPhone: Share → **Add to Home Screen**, open StudyHub from the new icon, then press **Turn on**. Apple allows it only this way.

## Email

**Admin → Settings → Email.** You need a free [Brevo](https://www.brevo.com) account, a confirmed sender address and an API key. The free plan sends 300 emails a day; the site uses at most 250 for alerts and keeps the rest for password codes.

People get an email about a message or an answer when they have been away for 10 minutes, at most once an hour for each chat. The morning exam email goes only to those who ask for it.

## AI

**Admin → AI studio.** You need an API key from [platform.claude.com](https://platform.claude.com/settings/keys) with credit on it. The AI writes with Claude Opus 5.6: $4 for a million tokens (pieces of words) read, $20 for a million written.

- **New questions:** 3 to 20 at a time. A second pass answers them without seeing the key, and removes any where the two answers differ.
- **New lesson and PDF:** a lesson that plays, notes, a quiz and a PDF, in three languages.
- **New questions every day:** off by default. "Wait for my check" is the safer choice.

Read everything before you publish. The AI can be wrong, and it must not be used for today's news.

Anthropic keeps what is sent to this model for 30 days. Student details are never sent. If the model declines a request, another Claude model answers it.

## For developers

- Worker: `backend/scripts/worker.sh`, started by `scripts/start.sh`. It runs `study:tick` every 15 minutes and the `default` and `slow` queues.
- Boards: `app/Services/Study/OfficialUpdates.php`. When a board changes its page, its "checked" time stops moving under **Exam updates → Official websites**.
- Keys typed in the admin panel are stored encrypted with `APP_KEY`. Changing `APP_KEY` means entering them again.
