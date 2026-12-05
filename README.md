# TaskMe

A personal daily task manager: dashboard with charts, Today / Upcoming / All Tasks views, a drag-and-drop Kanban board, quick add ("Pay electricity bill tomorrow 6pm high priority"), repeating tasks, in-app notifications, and **email reminders, overdue alerts and a daily summary**.

- **Frontend:** React + Vite + Tailwind CSS, `@dnd-kit`, `recharts`, `chrono-node`
- **Backend:** Node.js + Express, SQLite (`better-sqlite3`, no database to install), JWT + bcrypt
- **Email and scheduler:** `nodemailer` + `node-cron` (runs inside the server, every minute)

---

## 1. Setup on Windows

### 1.1 Install Node.js

1. Go to <https://nodejs.org> and download the **LTS** version (Node 20 or 22). Run the installer and accept the defaults.
2. Open a **new** Command Prompt or PowerShell window and check:

   ```
   node -v
   npm -v
   ```

   Both should print a version number (Node 18 or newer is required; use the LTS one).

> **Use the LTS version.** TaskMe uses two packages with native code (`better-sqlite3`, `bcrypt`). They ship ready-made Windows binaries for LTS versions of Node. On a brand-new odd-numbered Node release they may not exist yet and `npm install` would try to compile them (see Troubleshooting).

### 1.2 Get the project and install

Open Command Prompt or PowerShell **in the project folder** (the one containing this README):

```
npm install
npm run install:all
```

`npm run install:all` installs the root, `server` and `client` dependencies in one go. It can take a few minutes.

### 1.3 Create your settings file

Copy the example file:

```
copy server\.env.example server\.env
```

Open `server\.env` in Notepad and set at least **`JWT_SECRET`**. It must be a long random string. Generate one by running:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste the output after `JWT_SECRET=` (no quotes, no spaces). Leave the other lines as they are for now; email is set up in section 2.

| Variable | Meaning | Default / example |
| --- | --- | --- |
| `PORT` | Port the API listens on | `5000` |
| `JWT_SECRET` | Secret used to sign logins. **Required.** | long random string |
| `CLIENT_URL` | Address of the web app (used for CORS and links in emails) | `http://localhost:5173` |
| `SMTP_HOST` / `SMTP_PORT` | Mail server | `smtp.gmail.com` / `587` |
| `SMTP_USER` / `SMTP_PASS` | Mail login (for Gmail: an **App Password**) | see section 2 |
| `EMAIL_FROM` | "From" address | `TaskMe <you@gmail.com>` |
| `NODE_ENV` *(optional)* | `production` makes a weak `JWT_SECRET` a hard error | |
| `DISABLE_SCHEDULER` *(optional)* | `true` turns the reminder scheduler off | |

### 1.4 Add demo data (optional)

```
npm run seed
```

This creates a demo user and about 12 sample tasks (some overdue, some due today, some upcoming):

- Email: `demo@taskme.com`
- Password: `demo1234`

Running it again resets the demo user's data.

### 1.5 Run everything

```
npm run dev
```

This starts the API and the web app together.

- Web app: <http://localhost:5173>
- API: <http://localhost:5000> (health check: <http://localhost:5000/api/health>)

Log in with the demo account, or create your own on the sign-up page. Stop with `Ctrl + C`.

Other commands: `npm run server` (API only), `npm run client` (web app only).

---

## 2. Email reminders with Gmail

Without this step TaskMe still works: reminders create **in-app notifications** (the bell icon), and the emails that *would* have been sent are printed in the server window marked `DRY RUN`. To send real emails:

### 2.1 Create a Gmail App Password

Gmail does not accept your normal password for apps. You need an App Password, which requires 2-Step Verification.

1. Open <https://myaccount.google.com/security> and sign in.
2. Under **How you sign in to Google**, turn on **2-Step Verification** and finish the setup.
3. Open <https://myaccount.google.com/apppasswords>. (If you cannot find it, search for "App passwords" in the search box at the top of your Google Account page.)
4. Enter a name such as `TaskMe` and click **Create**.
5. Google shows a **16-character password**. Copy it now; you will not see it again. The spaces do not matter.

> If "App passwords" is missing, 2-Step Verification is off, or your account only uses security keys, has Advanced Protection, or is a work/school account whose administrator disabled it.

### 2.2 Put it in `server\.env`

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourname@gmail.com
SMTP_PASS=abcdefghijklmnop
EMAIL_FROM=TaskMe <yourname@gmail.com>
```

Use your Gmail address for both `SMTP_USER` and `EMAIL_FROM` (Gmail rewrites other "From" addresses). **Restart `npm run dev`** after editing `.env`.

On startup the server window should say `Email enabled: smtp.gmail.com:587` and `Email: SMTP login verified.` If email is not configured it prints a clear warning instead.

### 2.3 Test it

In the app: **Settings → Notifications → Send test email**. You will either get an email, or an explanation of what to fix (for example, "Gmail rejected the login. Use a 16-character App Password…"). Check the spam folder the first time.

---

## 3. How the emails and reminders work

The scheduler runs inside the server **every minute**, so the server must be running for reminders to go out (a closed or sleeping computer sends nothing; missed items from the last 7 days are picked up when it starts again).

| What | When it fires | What you get |
| --- | --- | --- |
| **Task reminder** | `reminder_at` has passed, the task is not done or deleted | Email "Time to complete: *title*" + an in-app notification |
| **Overdue alert** | `due_at` has passed and the task is still open (once per task) | Email "Overdue: *title*" + an in-app notification |
| **Daily summary** | Your chosen time, in **your** timezone (Settings), once a day | Email listing today's and overdue tasks grouped by priority. Skipped when there is nothing to list |

Details worth knowing:

- **Never twice.** Each reminder is marked as sent before the email goes out, so a restart or an overlapping run cannot send it again.
- **Failures are retried.** If sending fails, the next minute's run tries again, up to 3 attempts. After that the in-app notification is still created and the error is logged. A mail problem never stops the server.
- **Turning off "Email reminders"** in Settings stops the emails but you still get the in-app notifications.
- **Overdue alert after a reminder:** if a reminder email went out in the last 10 minutes (for example with the "At due time" option), the overdue alert waits so you do not get two emails back to back.
- **Editing a task:** changing the reminder time lets it fire again at the new time. Changing the due time lets the overdue alert fire again.
- **Repeating tasks:** completing one creates the next occurrence with fresh reminder and overdue state, so it gets its own reminder.
- **Summary window:** the daily summary is sent within an hour of your chosen time; if the server was off at that time it does not send a stale "morning" email hours later.

---

## 4. Project layout

```
taskme/
  package.json          root scripts (dev, server, client, seed, install:all, test)
  server/
    .env.example        copy to .env
    src/
      index.js          starts the API, email status check and scheduler
      app.js            Express app: helmet, CORS, rate limits, sanitising, routes, error handler
      db.js             SQLite schema + automatic migrations
      routes/           auth, tasks, stats, notifications, user
      services/         email, emailTemplates, scheduler, recurrence, notifications, rearm
      utils/            validation, time zones, security helpers
    test.js             HTTP API tests (starts its own server on a temporary database)
    test-scheduler.js   scheduler / email / recurrence tests (no real email is sent)
  client/
    src/
      pages/            Dashboard, Today, Upcoming, All Tasks, Kanban, Trash, Notifications, Settings, Login, Signup
      components/       ui kit, layout, tasks, dashboard, notifications, ErrorBoundary
      context/          auth, theme, toasts, confirm dialogs, tasks, notifications
```

## 5. Security notes

- Passwords are hashed with bcrypt; logins use JWTs that expire after 7 days. `JWT_SECRET` is required (a missing one stops the server; a placeholder or short one prints a warning, and is an error when `NODE_ENV=production`).
- `helmet` security headers; CORS only for `CLIENT_URL`; request bodies limited to 100 KB.
- Rate limits per IP (in memory, reset on restart): 20 failed logins or 10 failed password changes per 15 minutes, 10 sign-ups per hour, 5 test emails per 10 minutes.
- Request bodies are cleaned of control characters and prototype-pollution keys, every field is validated, all SQL uses prepared statements, and every dynamic value in an email is HTML-escaped.
- Every task, notification and statistic query is scoped to the signed-in user.
- Keep `server\.env` private: never commit or share it. The `.gitignore` already excludes it.

## 6. Tests

```
npm test                  # HTTP API tests against a real server and a temporary database
npm run test:scheduler    # reminders, overdue alerts, summaries, retries, repeating tasks, templates
```

Neither needs an email account or touches your real data.

---

## 7. Troubleshooting

**`'node' is not recognized`** — Node.js is not installed, or the window was opened before installing. Install the LTS version and open a **new** terminal.

**`npm install` fails on `better-sqlite3` or `bcrypt` (node-gyp, Python, Visual Studio errors)** — you are probably on a Node version without ready-made binaries. Install the **LTS** version of Node (20 or 22), delete the `node_modules` folders (root, `server`, `client`), and run `npm run install:all` again. As a last resort install "Desktop development with C++" from the Visual Studio Build Tools.

**PowerShell says `running scripts is disabled on this system`** — run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use Command Prompt instead.

**`JWT_SECRET is not set`** — you did not create `server\.env`, or `JWT_SECRET=` is empty. See section 1.3.

**`Port 5000 is already in use` / `EADDRINUSE`** — another program uses the port. Close it, or change `PORT` in `server\.env` **and** the proxy target in `client\vite.config.js`.

**Page loads but says "Cannot reach the server"** — the API is not running or crashed. Look at the server output in the terminal. Make sure you started it with `npm run dev` from the project root.

**Browser console shows a CORS error** — `CLIENT_URL` in `server\.env` must match the address in your browser exactly (default `http://localhost:5173`). Restart after changing it.

**"Too many failed login attempts"** — wait a few minutes (or restart the server) and try again.

**Send test email says "Email is not configured"** — `SMTP_HOST`, `SMTP_USER` or `SMTP_PASS` is empty in `server\.env`, or you did not restart the server after editing it.

**Gmail: "rejected the login" / error 535** — use the 16-character **App Password**, not your normal password; 2-Step Verification must be on; `SMTP_USER` must be the full Gmail address. Create a new App Password if unsure.

**"Could not connect to the mail server"** — check `SMTP_HOST=smtp.gmail.com` and `SMTP_PORT=587`, your internet connection, and that a firewall or antivirus is not blocking port 587.

**The test email arrives but reminders do not** — check, in this order: the server is running; the task has a reminder time that has passed (and the task is not done or in Trash); Settings → timezone is right (reminders use absolute times, summaries use your timezone); the server window shows `[scheduler]` lines. Reminders older than 7 days are ignored.

**Emails land in spam** — mark one as "Not spam" once. Gmail also limits sending to roughly 500 emails a day.

**Reminder times look wrong by a few hours** — set your timezone in **Settings → Preferences**. Dates are stored in UTC and shown in that timezone.

**I want to start over** — stop the server, delete `server\taskme.db` (and `taskme.db-wal`, `taskme.db-shm` if present), then run `npm run seed` or create a new account. Existing databases from earlier versions upgrade automatically on start.

**Daily summary did not arrive** — it must be switched on in Settings → Notifications, the time must have been reached while the server was running (within the hour after your chosen time), and there must be at least one task due today or overdue.
