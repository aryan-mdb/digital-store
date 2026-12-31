# Live updates, notifications, email and AI

## What runs without you

- The websites of PSSSB, PPSC, SSC, Railway RRB, UPSC, PSEB, CBSE, NEET and JEE Main are read every 15 minutes while the server is awake, and an open page refreshes itself every minute. New items appear on the home page and under **Exam updates**.
- A new answer key, result, admit card or exam date is also sent as a notification.
- **PSSSB, PPSC, SSC and Railway RRB need a computer in India.** They do not answer Render's Singapore server (checked on 30 December 2026). `backend/scripts/send-boards.php` reads them from a computer in India and sends the pages to the site. They stay up to date only while that script runs regularly.
- PPSC and Railway do not let visitors open a single notice from another website. Their updates open the board's list of notices and say which line to look for.
- Railway notices are read from the RRB Chandigarh page. The exam days of NTPC are inside PDFs, so they are copied by hand into `DAYS_IN_PDF` in `OfficialUpdates.php`. Add new exams there. They disappear by themselves when Railway publishes a newer exam schedule.
- Only titles, dates and links are kept. The PDFs stay on the board's website.

## Current affairs

The page `/current-affairs` keeps the last 366 days. While the server is awake:

- **PIB** (Government of India press releases) is read every 15 minutes in English and Hindi. The site shows the headline and a link.
- **Wikipedia** is read every 3 hours: its list of the year in India and its page for each day. The text is English, shortened, and credited under CC BY-SA 4.0.
- **Our own list** has the main events in English, Hindi and Punjabi. It does not grow by itself. Add a line to `backend/resources/study/affairs.php`.

A filter in `backend/app/Services/Study/CurrentAffairs.php` leaves out crime, accidents and small news. It works by words, so it sometimes keeps or drops the wrong item. `affairs-year.json` holds the year before 31 December 2026, so a new database is full at once.

Akashvani and newspapers are not used, because their terms do not allow their news to be published again.

## Keep the free server awake

Render's free server sleeps after about 15 minutes without a visitor. Nothing is checked or sent while it sleeps. It catches up on the next visit.

To check boards even when nobody visits, make a free job at [cron-job.org](https://cron-job.org) that opens `https://studyhub-mdb-api.onrender.com/up` every 2 hours. More often gives fresher updates but uses more hours. The free plan has 750 server hours a month for all your services together, so do not keep it awake all day. A paid Render plan does not sleep.

## Notifications on phones and computers

A popup asks each person when they open the site, and again two days after **Later**. They can also press **Turn on** on the home page or under Notifications. It is needed once on each device. It works in Chrome, Edge, Firefox and Safari.

On an iPhone: Share → **Add to Home Screen**, open AB Study Hub from the new icon, then press **Turn on**. Apple allows it only this way.

## Email

**Admin → Settings → Email.** You need a free [Brevo](https://www.brevo.com) account, a confirmed sender address and an API key. The free plan sends 300 emails a day; the site uses at most 250 for alerts and keeps the rest for password codes.

People get an email about a message or an answer when they have been away for 10 minutes, at most once an hour for each chat. The morning exam email goes only to those who ask for it.

## AI

**Admin → AI studio.** It works without any key.

- **Questions in one press:** the site makes them itself. Reasoning and maths never run out. General Knowledge, Punjab History and Culture, and Computer come from a list of 203 settled facts, which gives 406 questions for each exam. The daily quiz also takes from this list when the question bank runs low.
- **Questions on any topic, and lessons with a PDF:** press **Next**, copy the request, send it in the free ChatGPT or Gemini app, then paste the whole answer back. Ask for at most 10 questions at a time, because free apps cut long answers off.

Everything becomes a draft first. Read AI answers before you publish: they can be wrong, and the site cannot check facts that come from a chat app.

To add facts, edit `backend/resources/study/facts.php`.

### With a paid key (optional)

You need an API key from [platform.claude.com](https://platform.claude.com/settings/keys) with credit on it. The AI writes with Claude Opus 5.6: $4 for a million tokens (pieces of words) read, $20 for a million written.

- **New questions:** 3 to 20 at a time. A second pass answers them without seeing the key, and removes any where the two answers differ.
- **New lesson and PDF:** a lesson that plays, notes, a quiz and a PDF, in three languages.
- **New questions every day:** off by default. "Wait for my check" is the safer choice.

Read everything before you publish. The AI can be wrong, and it must not be used for today's news.

Anthropic keeps what is sent to this model for 30 days. Student details are never sent. If the model declines a request, another Claude model answers it.

## For developers

- Workers: `backend/scripts/worker.sh`, started twice by `scripts/start.sh`. `default` sends messages, notifications and email. `slow` reads boards, runs the AI and runs `study:tick` every 15 minutes.
- Sending boards from India: `php backend/scripts/send-boards.php path/to/boards.key https://studyhub-mdb-api.onrender.com/api` with PHP 8 and curl. It sends only the boards the site has not read lately. The site checks each page against the public key in `config/services.php` (or `BOARDS_PUBLIC_KEY`). Never put the private key in the repository.
- Boards: `app/Services/Study/OfficialUpdates.php`. When a board changes its page, its "checked" time stops moving under **Exam updates → Official websites**.
- Keys typed in the admin panel are stored encrypted with `APP_KEY`. Changing `APP_KEY` means entering them again.

## Job banners

The slides at the top of the home page are made in Admin, Job banners.

- Paste the job news and press "Fill the banner". With an AI key the form is filled at once. Without one, the page gives a request for ChatGPT or Gemini and reads the answer you paste back. Nothing is shown to students until you check the form and save it.
- A banner is shown until its last date to apply, by the date in India, or until the day you choose when there is no last date yet. The date is checked on every visit, so no timer is needed. Old banners stay in the admin list.
- "Expected" is shown until you say that the official notice is out.
- Slides are in the `sliders` table. The first three are in `backend/database/seeders/data/job_banners.php` and are added once.
- The Punjab Police figure of about 5,500 posts is from one news site (28 December 2026) that calls it unconfirmed. Change the banner when the notice comes out.
