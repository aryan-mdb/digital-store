# Classes 1 to 12, and offers

## NCERT textbooks
- The book list is `backend/resources/data/ncert.json`. It was made from ncert.nic.in on 30 December 2026.
- A chapter is fetched from ncert.nic.in when a student opens it, and kept on the server for a while (300 MB at most).
- NCERT allows free reproduction if the source is named. Keep the NCERT credit on the page, and never sell these books.
- Chapters over 75 MB are not fetched. The page gives a link to NCERT instead.
- NCERT's certificate comes from a new Let's Encrypt root, so `resources/openssl/isrg-root-ye.pem` is trusted for NCERT only.

## Revision notes and Class 10 tests
- Notes are original and live in `frontend/src/data/notes.js`. Add a class or subject there and its page appears.
- Class 10 questions are in `backend/database/seeders/data/class10_questions.php`. They load once.
- To show tests on another class page, create a category with the slug `class-9`, `class-12` and so on, and put the tests in it.

## Offers
- The yellow bar shows the newest running coupon with "Advertise at the top of the website" ticked (Admin, Coupons).
- "% off" on a product comes from its original price. Enter only a price you really sold it at.
