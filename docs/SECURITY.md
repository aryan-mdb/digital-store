# Security checklist

## Before launch

- [ ] **Replace every key that was ever committed.** Older versions of `backend/.env.example` on this public repository contained an `APP_KEY`, a database password, and NOWPayments and Coinbase keys. Deleting them from the file does not remove them from history. Create new ones at each provider.
- [ ] `APP_DEBUG=false` and HTTPS only
- [ ] `DEMO_*` removed
- [ ] New admin password, used nowhere else
- [ ] Razorpay webhook secret set
- [ ] Backups running, and one restore tested
- [ ] Privacy policy, terms and refund policy reviewed by a lawyer
- [ ] Independent security test

## What is in place

- Google sign-ins are checked on the server: signature, audience, issuer and expiry.
- Sign-up does not confirm the email address. Linking Google to an existing account needs its password, or replaces it.
- Passwords and codes are hashed. Codes last 5 minutes and allow 5 tries.
- Every staff route checks a permission on the server. Hiding a menu is not the protection.
- Paid files have no public address; each request checks the purchase. PDFs carry the buyer's details.
- Correct answers are not sent to the browser until the test is submitted. Time and marks are decided on the server.
- Prices and coupons are calculated on the server. Payment signatures are verified, and repeated webhooks do nothing.
- User text is shown as text, never as HTML.
- Sign-in, codes, chat, posting and uploads have rate limits.
- Emails and phone numbers are not shown to other students. A first message is a request that must be accepted.

## Known limits

- Screenshots and copying cannot be fully prevented.
- Some PDFs (encrypted, or newer compressed formats) cannot be watermarked.
- The sign-in token is kept in the browser's local storage, so a script-injection bug would be serious. A strict content security policy is still to be added.
- No two-step sign-in for admins yet.
- Uploads are checked for type and size, not scanned for viruses.
