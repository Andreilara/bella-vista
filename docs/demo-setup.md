# Bella Vista demo setup

Use Windows PowerShell, Node.js 24, and a writable copy of the project. Run these commands from the repository. Keep your existing `.env.local` if it already contains settings.

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd ci
```

Set these values in `.env.local`. Existing administrator and front desk passwords are stored in the database. `ADMIN_PASSCODE` sets the initial `admin` password when the database has no staff.

```dotenv
SITE_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
ADMIN_PASSCODE=replace-with-your-demo-password
```

Local SQLite upgrades to schema version 9 when the app opens it. You can take a copy of the database before opening the upgraded app. For an existing Turso deployment, run `node scripts/turso-setup.mjs` with the server's Turso environment before deploying the updated code.

## Gmail API

1. Enable Gmail API in a Google Cloud project. Configure the OAuth consent screen and add your Bella Vista demo mailbox as a test user if the app is in testing mode.
2. Create a Web application OAuth client. Add `https://developers.google.com/oauthplayground` as an authorized redirect URI. In OAuth Playground settings, enable **Use your own OAuth credentials** and enter that client's ID and secret.
3. Authorize only `https://www.googleapis.com/auth/gmail.send` while signed in as the demo sender. Exchange the authorization code for tokens and copy the refresh token. If a test refresh token expires, repeat authorization before the demo.
4. Set `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, and `GMAIL_SENDER` in `.env.local`. `GMAIL_SENDER` is the authorized mailbox address. Guests receive ordinary email.

[Gmail server-side authorization](https://developers.google.com/workspace/gmail/api/auth/web-server) · [OAuth Playground](https://developers.google.com/oauthplayground)

If the Playground keeps reusing an access token, save the sender address, client ID, and current secret in `.env.local`, then run `node scripts/gmail-setup.mjs`. Approve the Google consent screen and paste the resulting browser address into the same local terminal. The command exchanges the code and saves the refresh token after Google confirms send permission. Run `node scripts/gmail-setup.mjs --check` to check the saved token without sending mail.

## Mock checkout

Set `PAYMENT_MODE=mock` in `.env.local`. The demo checkout runs inside Bella Vista without a payment provider or webhook. The PayMongo adapter remains in `lib/paymongo.js` for future integration and is inactive in this flow.

1. In **Reserve**, select dates and complete the guest details. In **Step 3**, accept the terms and click **Pay**.
2. Select **Maya** or **GCash** in the method picker. The demo opens a form with a generated Philippine-format placeholder number and six-digit OTP. Both fields are read-only.
3. For the card demo, choose **Credit/Debit Card**. The form fills in a generated sixteen-digit number, future expiry, CVV and fictional name. The number cannot pass real card validation.
4. Click **Pay now**. After a short delay, confirm that the success page displays a `MOCK-XXXXXX` reference, the 50% deposit received and the balance due at check-in. In the staff booking ledger, confirm that the entry shows the amount, method, reference, date and **Paid in demo mode**.

## Deploy to Vercel

1. Set `SITE_URL` and `NEXT_PUBLIC_SITE_URL` to the deployed HTTPS address in Vercel. Add the Turso and Gmail settings from `.env.example` and set `PAYMENT_MODE=mock` on the target Vercel environment. Use Node.js 24. Set `ADMIN_PASSCODE` for a fresh database.
2. Back up the intended Turso database, then run `node scripts/turso-setup.mjs` with credentials for that database. Use `node scripts/turso-setup.mjs --check` to check the schema without changing it.
3. Deploy. Open the deployed site, verify administrator sign-in and complete a mock booking. Refresh the payment result and confirm that the voucher and deposit persist. Test a Gmail password reset from a different test inbox.

[Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables)

## Run the demo

```powershell
npm.cmd run dev
```

Open `http://localhost:3000` and sign in at `/sign-in`. Select **Create an account** in Step 3 to try manual sign-up with the reservation details filled in. Use an email inbox you can open to test confirmation, reference recovery, and password reset.

```powershell
npm.cmd test
$env:ALLOW_PLACEHOLDER_SITE = '1'
npm.cmd run build
Remove-Item Env:ALLOW_PLACEHOLDER_SITE
```
