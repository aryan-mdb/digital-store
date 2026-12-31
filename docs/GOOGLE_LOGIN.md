# Turn on "Continue with Google"

The code is ready. Google needs one free Client ID that belongs to you. It is not a secret and there is no charge.

1. Open <https://console.cloud.google.com/> with the Google account that should own the login, and create a project called `AB Study Hub`.
2. Open **Google Auth Platform**, press **Get started**, and fill in the app name (`AB Study Hub`), your support email, **External** audience and a contact email.
3. Open **Clients**, then **Create client**. Choose **Web application**.
4. Under **Authorised JavaScript origins** add `https://studyhub-mdb.onrender.com`. No slash at the end. Leave the redirect addresses empty.
5. Press **Create** and copy the **Client ID**. It ends in `.apps.googleusercontent.com`.
6. Under **Audience**, press **Publish app**. Until then only the test users you list can sign in.
7. In Render, open `studyhub-mdb-api`, then **Environment**. Add `GOOGLE_CLIENT_ID` with that value and save.

The button appears on the log in and sign up pages after the server restarts. A new address, such as your own domain, must be added in step 4 as well.

To try it on your own computer, add `http://localhost` and `http://localhost:5173` in step 4 and put the ID in `backend/.env`.

## How accounts are matched

- The server checks Google's signature on every sign-in. The browser is not trusted.
- A new Gmail address creates an account. The student can add a password later in Profile.
- If the email already has a password account, the student enters that password once to connect the two. Someone who does not know it can continue with Google, which removes the old password and signs out other devices.
