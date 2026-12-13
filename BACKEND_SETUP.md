# Shared database: Neon + Railway

The app now has its own server (`server/`). Railway runs the server; Neon holds the database.

```
 Phones / laptops ──https──▶ Railway: node server/server.js ──TLS──▶ Neon PostgreSQL
   (index.html)               serves the app + /api                 all data, users, logs
```

When the app is opened from the Railway address, it signs in on the server, loads everything from the database and saves every change back within a second. Opened any other way (the Claude artifact, a file on your computer), it keeps working on that browser only, exactly as before.

## 1. Create the database on Neon

1. Sign in at neon.tech and choose **New project**. Pick the region closest to your Railway region, for example AWS Asia Pacific (Mumbai or Singapore).
2. Open **Connect**. Copy the connection string. It looks like `postgresql://neondb_owner:…@ep-…-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.
3. You do not need to create any tables. The server creates them the first time it starts (`server/schema.sql`).

## 2. Point Railway at it

1. Push this repository to GitHub (main branch). Railway sees `package.json` and runs `npm install`, then `npm start`.
2. In Railway, open the service and go to **Variables**. Add:
   - `DATABASE_URL`: the Neon connection string from step 1.
   - Optional: `LOCK_MINUTES` (default `0`, meaning no waiting after wrong passwords).
   - `ADMIN_INITIAL_PASSWORD`: a first password for the administrator. It needs 8 or more characters with a letter and a number, and must not contain "admin". It is used only once, while the database has no users.
3. Redeploy. In **Deploy logs** you should see `First administrator created …` and `Project Management server on port …`.
4. Under **Settings → Networking**, make sure the service has a public domain. Railway gives HTTPS automatically.

## 3. First sign-in and loading the data

1. Open the Railway address. Sign in with user ID `admin` and the `ADMIN_INITIAL_PASSWORD`.
2. You are asked to choose a new password. From now on only the hash of it is stored.
3. The database is empty, so you see **Load the first data**. Choose one:
   - **Upload the data in this browser**: use this if you have already been working in the app on this device.
   - **Start from the demo data**: use this for a fresh start.
   - **Load from a backup or export file**: use this to restore a **Full backup** (see Backups below), or to bring in an **Export all data (JSON)** file made on another device. The app shows what is in the file (date, who made it, projects, users) before anything is loaded.
4. A list of every user with a temporary password is shown once. Download it (CSV), give each person their own user ID and password, then delete the file. Each person must set their own password at first sign-in.

Have data on another device? On that device, go to **Settings → Data for the shared database → Export all data (JSON)**. Copy the file to the device you will sign in from and choose **Load from a backup or export file** in step 3.

While the database is empty, nothing can be saved into it from a phone or browser that still holds older data; it shows the first-load screen instead (so an old open tab cannot half-fill a new database and block the restore).

## 4. Running from now on

- **Saving:** every change is saved to Neon about a second after it is made. The top bar shows *Saving… / Saved / Offline — will retry*. If the connection drops, changes stay on the device and are sent when it comes back.
- **Other people's changes:** these appear within 20 seconds, or straight away when you return to the tab. Two people editing different records of the same list (two DPRs, two indents) never overwrite each other. The server merges them record by record.
- **Users:** the administrator adds and edits users in **Masters → Users**. A new user or **Reset password** shows a temporary password once. Resetting signs that person out everywhere. Deactivating a user signs them out at once.
- **Support & issues:** anyone can raise an issue from **Knowledge → Support & issues**. The server sends each person only their own issues. The administrator (MD or anyone with Masters) sees all of them, replies, sets the status, root cause and resolution, and uses **Analysis** to see which areas keep having the same problem. Screenshots and photos can be attached; only the person who raised the issue and the administrator can open them. To show the team how it works, the administrator can press **Load sample issues**, and later **Remove sample issues**.
- **Own password:** anyone can change their password from **Change password** under their name in the menu. Their other devices are then signed out.
- **What is shared and what is personal:** project data is common to everyone, as intended: projects, DPRs, approvals, bills, stock, users and settings. So when one person saves a DPR, the others see it. Each person's screen stays their own: which account and project they picked, tabs, filters, searches, report dates, selections and unfinished forms. These are kept on that person's computer and never sent to others. To limit what a person sees, use **Masters → Users → Edit → Projects visible** (only selected projects or locations) and **Modules**.
- **Dates stamped 16 Nov 2026:** records made on the live app before 3 Dec 2026 carry the demo date. Once, as administrator, go to **Settings → Dates stamped 16 Nov 2026 → Check dates**, look through the list, then **Apply**. Undo is in the same place.
- **Logs:** go to **Settings → Server logs**. *Sign-ins* covers every sign-in, failed sign-in and lock-out. *Data changes* records who changed which list, when and from which IP. *Activity* is the app's activity log, stamped with the real signed-in user.

## How passwords and data are protected

| What | How |
|---|---|
| Passwords | Hashed on the server with scrypt and a random salt per user. The plain password is never stored, and the hash never leaves the server; no API response contains it. |
| Sessions | A random 256-bit token in an HttpOnly, SameSite=Strict, Secure cookie. Scripts on the page cannot read it. The database keeps only its SHA-256. Sign-ins expire after 12 hours. |
| Wrong passwords | No waiting time: a user can try again at once (`LOCK_MINUTES=0`, the default). Every wrong password is recorded in **Server logs → Sign-ins**. Only automated guessing is stopped: 200 failures from one network within 15 minutes pause that network (`IP_FAILS`). To lock a user after 5 wrong passwords instead, set `LOCK_MINUTES` (for example 15) on Railway. |
| Forged requests from other sites | Every change must carry the app's own header, a matching Origin and a JSON body. Cookies are SameSite=Strict. |
| SQL injection | Every query uses parameters. Tested with injected user IDs and query strings. |
| Who may do what | Sign-in is required for all data. Users, role access (`roleAcc`) and approval limits (`doa`) can be changed only by the MD or a user with the Masters module. A user cannot change their own role or switch to another role. |
| Files on the server | Only the app files are served (`index.html`, `sw.js`, manifest, icons). `server/`, `.env` and everything else return 404. |
| Database connection | TLS with certificate checking (Neon requires it). |
| Browser headers | Content-Security-Policy, X-Frame-Options DENY, nosniff, HSTS on HTTPS, and a strict referrer policy. |

Per-module screens (who can open DPRs, bills and so on) are still controlled by the app, as before. The server enforces sign-in and administrator-only data, and records who made every change, so nothing can be changed anonymously.

## Testing it yourself

The tests need a new, empty PostgreSQL database, either a Neon branch or a local one:

```
npm install
DATABASE_URL="postgresql://…/empty_test_db?sslmode=require" npm test
```

The test run covers 23 checks. They include sign-in, forced password change, lock-out, CSRF, SQL injection, path traversal, oversized uploads, two users saving at once and incremental sync. Do not run the tests against your live database: they create test users.

## Run on your own computer (VS Code)

```
npm install
cp .env.example .env              # then fill in DATABASE_URL and ADMIN_INITIAL_PASSWORD
node --env-file=.env server/server.js
```

Open http://localhost:3000 (`--env-file` needs Node 20 or newer). After changing anything in `src/`, rebuild with `npm run build` (needs Python 3).

## Turning on the AI assistant (optional)

The assistant (the ✦ Ask button), AI reading of messy BOQ files and the AI WBS proposal use Claude. Inside claude.ai they work on their own. On your Railway site they need an Anthropic API key; without one, the assistant gives search answers from the SOPs and the BOQ / WBS use the built-in rules. Everything else in the software works the same either way.

1. Create an API key at console.anthropic.com (Settings → API keys) and add a payment method there. Usage is billed by Anthropic to that account.
2. In Railway → your service → **Variables**, add:
   - `ANTHROPIC_API_KEY` = the key (keep it secret; it is never sent to the browser)
   - optional `AI_MODEL` = the model to use (default `claude-sonnet-5-5`)
   - optional `AI_DAILY_LIMIT` = AI requests per user per day (default 300; `0` turns AI off)
3. Railway redeploys. Open the site, click **✦ Ask**: the badge next to "Ask" shows **AI** when it is on, **Search only** when it is off.

Only signed-in users can use it, each within the daily limit. Test it with `npm run test:ai` (uses a fake AI service, no key needed).

## Phone notifications (first-call reminders)

Nothing to set up: the server makes its own key pair the first time someone switches notifications on and keeps it in the database (table `push_keys`). To use your own keys instead, set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` on Railway (base64url, the usual Web Push format); never share the private key. `PUSH_OFF=1` stops the reminders.

- Each person switches them on per phone: **Sales & CRM → My work** (Sales Executive, Sales Manager) or **Settings → Phone notifications** → "Turn on notifications on this phone", then allow notifications.
- Android: Chrome works as is (installing the app is better). iPhone: iOS 16.4 or later, and only from the app **added to the Home Screen** (Share → Add to Home Screen), opened from there.
- Every minute the server looks for leads not called within the first-call time (Sales & CRM settings, default 2 hours) and sends each lead once to its owner and to the Sales Manager. Nothing is sent outside the hours in the settings (default 8:00–21:00, India time); those go out next morning. Only leads of the last 3 days are sent.
- Tapping a notification opens the lead in Sales & CRM.

## Backups

Two kinds of backup, used together:

1. **Neon's own history** (nothing to do): **Branches → Restore** goes back to any moment in the retention window (Free plan 6 hours, Launch up to 7 days, Scale up to 30 days). Paid plans can also take scheduled snapshots. Neon's connections are always encrypted (TLS) and the data is encrypted on disk.
2. **Your own copy: Settings → Full backup** (administrator, company server). **Download full backup** gives one file, `project-management-backup-YYYY-MM-DD.json`, with every list, the users (no passwords or password hashes), the images attached to support issues, the server logs (sign-ins, data changes, activity) and the date-correction history. Every download is recorded in the sign-in log.
   - Keep it like a cheque book: it holds all company data. Copy it to a pen drive or an encrypted drive. To email it, put it in a password-protected zip (7-Zip, AES-256) and send the password separately (SMS or phone call).
   - A suggested routine: once a week, and before any big change (moving the database, a new version of the app).

**Restoring a Full backup** (for example into a new Neon database):

1. Create the new, empty database and put its connection string in Railway's `DATABASE_URL`. Railway restarts the app and creates the tables.
2. Sign in as `admin` with `ADMIN_INITIAL_PASSWORD` and choose a new password.
3. On **Load the first data**, choose **Load from a backup or export file**, pick the backup file, check the summary, and choose **Load into the database**.
4. The lists and users are loaded first. Then the support images and logs are added in parts, with progress shown. If the connection drops, **Try adding the rest again** carries on from where it stopped (nothing is added twice). This must be done within 6 hours, by the same administrator.
5. Everyone gets a new temporary password (shown once, with a CSV download) — passwords are never inside a backup. Your own administrator sign-in stays as you set it in step 2.

A file that was cut off during download is refused ("download it again"). An **Export all data (JSON)** file can be loaded the same way, but it has only the lists and users — no images or logs.

Not inside any backup: drawings and PDFs uploaded under **Files** are still kept in the browser where they were uploaded (only their register is in the database). Moving them to cloud storage is the next step if they need to be shared and backed up.
