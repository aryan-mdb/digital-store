# StudyHub progress

Updated 29 December 2026. Branch: `studyhub`. Status: live on the testing server (https://studyhub-mdb.onrender.com), **not ready for production**.

## Works, and was tested

| Area | What |
| --- | --- |
| Accounts | Sign-up with a code and password, log in, forgot password, devices, blocked users, account deletion |
| Roles | Admin, teacher and moderator, checked on the server |
| Marketplace | Products of 9 types, filters, search, free preview, reviews, wishlist, packs, cart, coupons, free items |
| Payments | Razorpay order, signature check, webhook, "check again", refund. Tested with a simulated gateway only (see Blocked). |
| Library | Access check, watermark, page reader, resume, bookmarks, notes, search, limited-time access |
| Tests | 7 question types, server timer, negative marking, autosave that survives a reload, results, rank, solutions |
| Daily quiz | One attempt a day, points, streak, leaderboard |
| Doubts | Ask, photo, formulas, answers, votes, accept, teacher verification, follow, similar questions |
| Communities | Public, approval and code-only groups, notice board, moderators, bans |
| Chat | Group and one-to-one, requests, replies, reactions, attachments, edit, pin, search, mute, block, read marks |
| Staff | Products, questions with CSV import, tests, coupons, reports, refunds, revenue with CSV, roles, audit log, inbox |
| Site | Phone and desktop, light and dark, policy pages |

## Partly done

- **Hindi and Punjabi**: menus, home page and main buttons. Other text is English.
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
| Email and SMS codes | Mail and MSG91 accounts. The testing server shows sign-up codes on screen. Code login and password reset cannot work there until then. |
| Google login | Google OAuth client |
| AI tutor | AI provider key and a monthly budget |
| Going live | Owner approval, domain, database, new keys (see [security checklist](docs/SECURITY.md)) |

## Not started

- Phase 4: AI tutor, study partner matching, flashcards, focus rooms, quiz battles
- Phase 5: institutes, subscriptions, teacher commission and payouts
- Phase 6: live classes, video rooms, load testing, virus scanning, content security policy, two-step sign-in
- Text highlights in the reader, polls, group chats outside communities, part refunds, S3 storage

## Test results, 29 December 2026

- Backend: 52 tests passed on SQLite and the same 52 on PostgreSQL 17
- Frontend: build passed, lint 0 errors (style warnings remain)
- Browser (Chrome): 19 public pages at desktop and phone width; student, teacher, admin, chat and test-taking journeys; 25 signed-in pages at phone width
- Testing server (Chrome): 19 public pages, sample question, PDF preview, Hindi, sign-up, password login, library, reader, cart, mock test, daily quiz and account deletion passed. Staff pages were not checked there.
- Not tested: a real payment, real email or SMS, Safari and Firefox, many users at once

## Known issues

- Some encrypted or newly compressed PDFs cannot be watermarked.
- Files over 8 MB are lost when a free Render server restarts.
- The struck-through prices in the sample products are examples, not past prices. Change them before selling.

## Changed from the older code

- Based on `staging`. The Careers, Gaming and home slider pages were taken out of this branch's website. They are still on `staging`, and their API and tables are untouched.
- Composer packages updated; `setasign/fpdi` and `setasign/fpdf` added for watermarks.
- New migrations, which only add: `2026_12_29_000001_studyhub_foundation`, `_000002_studyhub_community`, `_000003_studyhub_exams`.
- For the full file list: `git diff --stat staging...studyhub`

## Next

1. Add Razorpay test keys to the testing server.
2. Connect email, then turn off on-screen codes.
3. Weak-topic report and flashcards, which need no outside account.
4. Choose an AI provider and budget for Phase 4.
