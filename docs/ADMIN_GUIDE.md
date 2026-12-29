# Admin guide

Log in with an admin or staff account and choose **Staff panel**.

## Who can do what

| Role | Can |
| --- | --- |
| Admin | Everything |
| Teacher | Add and edit their own products, questions and tests; verify answers to doubts |
| Moderator | Handle reports: dismiss, remove content, block accounts |

Give a role in **Users and roles** → edit → tick Teacher or Moderator.

## Sell notes

1. **Products** → Add Product. Choose the type, category, price and file.
2. Set "Free preview pages" so people can look before buying.
3. Untick "Buyers may download it" to allow reading on the site only. This makes copying harder; it cannot stop screenshots.
4. "Price before discount" is shown struck through. Enter only a price you really charged.

Upload only material you wrote or are licensed to sell.

**A pack:** type "Complete pack", then tick what is inside. Buyers get all of it.

## Make a test

1. **Question bank** → Add question, or download the sample CSV, fill it in and import it. If one row is wrong, nothing is imported and the message names the row.
2. **Tests** → New test. Set time and marks, add questions, tick Published, save.
3. To sell tests, create a "Test series" product first, then choose "Buyers of …" under "Who can take it".

The daily quiz builds itself from questions marked "May appear in the daily quiz".

## Orders and refunds

Open the order → **Refund order** → give a reason. The full amount returns to the buyer and their access ends. This cannot be undone. Part refunds are not supported.

If a buyer says "I paid but it says pending", ask them to press "I have paid, check again" on the order page.

## Every day

- **Reports**: content students flagged
- **Contact inbox**: reply from your own email, then mark as done
- **Audit log**: who changed prices, roles, coupons and refunds. It also lists accounts opened from many networks. Mobile data can cause that, so ask before you block anyone.

The privacy policy, terms and refund policy are starting text. Have them checked before launch; they are in `frontend/src/pages/public/InfoPages.jsx`.
