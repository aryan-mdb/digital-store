# AB Study Hub progress

Updated 29 December 2026. Branch: `studyhub`. Status: live on the testing server (https://studyhub-mdb.onrender.com), **not ready for production**.

## Works, and was tested

| Area | What |
| --- | --- |
| Accounts | Email and password sign-up, log in, Google sign-in code (needs a Client ID), forgot password, devices, blocked users, account deletion |
| Roles | Admin, teacher and moderator, checked on the server |
| Marketplace | Products of 9 types, filters, search, free preview, reviews, wishlist, packs, cart, coupons, free items |
| Payments | Razorpay order, signature check, webhook, "check again", refund. Tested with a simulated gateway only (see Blocked). |
| Library | Access check, watermark, page reader, resume, bookmarks, notes, search, limited-time access |
| Daily desk | A quiz for each exam, PSSSB Clerk pattern and mocks, stock warnings, PSSSB news ([guide](docs/DAILY_CONTENT.md)) |
| Tests | English, Hindi and Punjabi, switchable during the test; 7 question types, server timer, negative marking, autosave that survives a reload, results, rank, solutions |
| Daily quiz | One attempt a day, points, streak, leaderboard |
| Doubts | Ask, photo, formulas, answers, votes, accept, teacher verification, follow, similar questions |
| Communities | Public, approval and code-only groups, notice board, moderators, bans |
| Chat | Group and one-to-one, requests, replies, reactions, attachments, edit, pin, search, mute, block, read marks |
| Staff | Products, questions with CSV import, tests, coupons, reports, refunds, revenue with CSV, roles, audit log, inbox |
| Site | Phone and desktop, light and dark, policy pages |

## Partly done

- **Hindi and Punjabi**: menus, home page, sign-in, tests, quiz and the starter questions. English-grammar questions stay in English. A teacher adds translations for new questions in the form or CSV. Notes and other text are English.
- **Chat** checks for new messages every 3 seconds. It does not use WebSockets.
- **Planner** is a task list. No timetable or reminders.
- **Results** cover one test. No long-term weak-topic report.
- **Notifications** are inside the site only. No email or push.
- **Video and audio** files play in the reader. There is no course structure or streaming.
- **Policy pages** are starting text and need a legal check.

## Blocked: needs something from the owner

| Item | Needs |
| --- | --- |
| Real payment test | Razorpay test keys on the testing server, then KYC for live |
| Password reset email | A mail account. Reset cannot work on the testing server until then. |
| Google login | A Google Client ID ([steps](docs/GOOGLE_LOGIN.md)). The button stays hidden until then. |
| AI tutor | AI provider key and a monthly budget |
| Going live | Owner approval, domain, database, new keys (see [security checklist](docs/SECURITY.md)) |

## Not started

- Phase 4: AI tutor, study partner matching, flashcards, focus rooms, quiz battles
- Phase 5: institutes, subscriptions, teacher commission and payouts
- Phase 6: live classes, video rooms, load testing, virus scanning, content security policy, two-step sign-in
- Text highlights in the reader, polls, group chats outside communities, part refunds, S3 storage

## Test results, 29 December 2026

- Backend: 60 tests passed on SQLite. The sign-in, test and shop suites also passed on PostgreSQL 17.
- Frontend: build passed, lint 0 errors (style warnings remain)
- Browser (Chrome): 19 public pages at desktop and phone width; student, teacher, admin, chat and test-taking journeys; 25 signed-in pages at phone width
- Testing server (Chrome): 19 public pages, sample question, PDF preview, Hindi, sign-up, password login, library, reader, cart, mock test, daily quiz and account deletion passed. Staff pages were not checked there.
- Not tested: a real payment, a real Google sign-in, real email, Safari and Firefox, many users at once

## Known issues

- Some encrypted or newly compressed PDFs cannot be watermarked.
- Files over 8 MB are lost when a free Render server restarts.
- The struck-through prices in the sample products are examples, not past prices. Change them before selling.

## Changed from the older code

- Based on `staging`. The Careers, Gaming and home slider pages were taken out of this branch's website. They are still on `staging`, and their API and tables are untouched.
- Mobile number and one-time-code login removed at the owner's request.
- Composer packages updated; `firebase/php-jwt` added for Google sign-in; `setasign/fpdi` and `setasign/fpdf` added for watermarks.
- New migrations, which only add: `2026_12_29_000001_studyhub_foundation`, `_000002_studyhub_community`, `_000003_studyhub_exams`, `_000004_google_login_and_question_translations`, `2026_12_30_000001_exam_patterns_and_daily_desk`.
- For the full file list: `git diff --stat staging...studyhub`

## Next

1. Add Razorpay test keys to the testing server.
2. Add the Google Client ID and connect email.
3. Weak-topic report and flashcards, which need no outside account.
4. Choose an AI provider and budget for Phase 4.

## Classes, NCERT books and new look (30 December 2026)
- Classes 1 to 12 with NCERT books read on the site, Class 10 notes and tests, offer bar, Buy buttons on cards, phone menu. See [docs/CLASSES_AND_OFFERS.md](docs/CLASSES_AND_OFFERS.md).
- Checked: all backend tests, and Chrome on desktop, phone and dark mode.

## Razorpay check (30 December 2026)
- Checked with real test keys on a local copy: a failed payment, a retry in the same popup, signature check, and the product in the library.
- Fixed: the cart could preselect crypto before settings loaded, and a failed payment moved the page on while the popup was still open. Online payments below 1.00 are refused, and a bad signature returns 400.
- Not checked: the webhook with a real Razorpay call. It needs RAZORPAY_WEBHOOK_SECRET on the server.

## App-like design, live updates, notifications and AI (30 December 2026)
- New phone design: chat, cart and notifications always in the header, a bottom bar on every page, and a menu with every feature.
- Crypto payments removed. Razorpay is the only online method.
- Updates from eight boards on the home page, notifications for phones and computers, email alerts, AI studio. See [docs/UPDATES_NOTIFICATIONS_AI.md](docs/UPDATES_NOTIFICATIONS_AI.md).
- Checked: all backend tests, Chrome at phone and desktop size, all eight boards, and a real notification through Google's push service.
- Not checked: writing with a real AI key, sending through a real Brevo account, and an iPhone.
