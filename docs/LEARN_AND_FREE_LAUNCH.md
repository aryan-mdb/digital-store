# Learn section and the free launch

## Learn

`/learn` has seven courses with 37 lessons: maths tricks, Indian history, Punjab, vitamins and science, reasoning, polity, and English grammar. Every lesson is written in English, Hindi and Punjabi.

- The text is in `frontend/src/data/learn/`. Each piece of text is `[English, Hindi, Punjabi]`, or one string when it is the same in all three.
- `LessonPlayer.jsx` plays a lesson like a video. It shows the lines one by one and reads them with the voice installed on the student's device. These are not video files. Without a voice for the chosen language, the lesson plays with text only. Punjabi voices are missing on many devices.
- Finished lessons are remembered in the browser, not in the account.
- The content was written with AI. Have a teacher check it, above all the Punjabi text and the religious history.

After changing a lesson, make the PDFs again and commit them:

```
cd frontend
npx vite build && npx vite preview --port 4173
node scripts/make-notes-pdf.mjs
```

The script needs Chrome. It writes the course PDFs to `frontend/public/notes` and three-language books for five products to `backend/resources/notes`. `StudyHubSeeder` copies those books to the product files on every start.

JEE Mechanics and NEET Cell and Genetics still have the old short English notes.

## Everything is free

The migration `2026_12_30_000003_free_launch` set every price to 0 and took the coupons off the site. The old prices are in the `settings` table under `prices_before_free`. New products get whatever price the admin gives them.

To charge again, either set prices in Admin, Products, or undo the migration, which restores the old prices of products that are still at 0. It must be the last migration that ran:

```
php artisan migrate:rollback --path=database/migrations/2026_12_30_000003_free_launch.php
```

If that migration is undone, delete its file as well, or the next deploy makes everything free again.

A new, empty database is seeded with the original prices after migrations run, so set prices to 0 in Admin after replacing the database.
