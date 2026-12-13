<div align="center">

# TaskMe

**A personal daily task manager with a dashboard, Kanban board, natural-language quick add, repeating tasks, in-app notifications and email reminders.**

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Turso%20%2F%20node%3Asqlite-003B57?logo=sqlite&logoColor=white)

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [How it works](#how-it-works)
- [Getting started (Windows)](#getting-started-windows)
- [Email reminders with Gmail](#email-reminders-with-gmail)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Reminders, overdue alerts and the daily summary](#reminders-overdue-alerts-and-the-daily-summary)
- [API reference](#api-reference)
- [Data model](#data-model)
- [Project structure](#project-structure)
- [Security](#security)
- [Testing](#testing)
- [Deployment](#deployment)
- [Deploying on Render (free, with saved accounts)](#deploying-on-render-free-with-saved-accounts)
- [Troubleshooting](#troubleshooting)
- [Known limitations and ideas](#known-limitations-and-ideas)

---

## Overview

TaskMe is a full-stack task manager built to be run by one person on their own computer or a small server. There is nothing to install besides Node.js: locally the database is a single SQLite file, in production it is a free hosted SQLite database (Turso) so accounts survive restarts, and email is optional. It still supports several user accounts, with every task, notification and statistic scoped to the signed-in user.

It combines the views people actually use day to day (Today, Upcoming, Kanban, Trash), a dashboard with live charts, and a scheduler that sends reminder emails, overdue alerts and a daily summary at the right time in each user's own timezone.

## Live demo

> **App:** <https://YOUR-APP-NAME.onrender.com> (replace with your link after deploying; see [Deploying on Render](#deploying-on-render-free-with-saved-accounts))
>
> Anyone can create their own account on the sign-up page. Each account has its own private tasks, and everything is stored in a hosted database, so it is still there after the server sleeps, restarts or is redeployed.

## Screenshots

| Dashboard | Kanban board |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Kanban board](docs/screenshots/kanban.png) |

| Today (quick add) | Dark mode |
| --- | --- |
| ![Today](docs/screenshots/today.png) | ![Dark mode](docs/screenshots/dark-mode.png) |
-->

## Features

### Tasks
- **Full task form:** title, description, status (To Do / In Progress / Done), priority (High / Medium / Low), category (free text with suggestions from your existing categories), due date and time, reminder, and repeat.
- **Reminder presets:** At due time, 30 minutes before, 1 hour before, 1 day before. The reminder follows the due time if you change it.
- **Repeating tasks:** daily, weekdays (Monday to Friday) or weekly. Completing a task creates the next occurrence with a fresh reminder. Completing a long-overdue repeating task rolls the next one forward into the future.
- **Friendly dates:** "Today 6:00 PM", "Tomorrow", "Overdue by 2 days". Overdue tasks are highlighted in red; done tasks are struck through and muted.
- **Trash:** deleting moves a task to Trash. Restore it, delete it permanently, or empty the Trash, each with a confirmation.

### Views
| View | What it shows |
| --- | --- |
| **Dashboard** | Stat cards, charts, today's focus list and a progress ring |
| **Today** | Everything due today, plus overdue tasks from earlier days |
| **Upcoming** | Open tasks grouped into Tomorrow, This week and Later |
| **All Tasks** | Every task, sortable by due date, priority or creation time |
| **To Do / In Progress / Completed** | Tasks filtered by status |
| **Kanban Board** | Three columns with drag and drop between and within columns; order and status are saved |
| **Trash** | Deleted tasks |
| **Notifications** | Full list of in-app notifications with read / unread |

### Quick add
Type a sentence and TaskMe understands it, showing a preview of what it parsed before you press Enter:

```
Pay electricity bill tomorrow 6pm high priority #bills
Standup every weekday 9am
Water plants weekly
```

It extracts the date and time (using `chrono-node`), the priority (`high priority`, `priority low`, `urgent`, `!high`), a category (`#tag`) and a repeat rule (`daily`, `every weekday`, `weekly`). A date without a time defaults to 6 PM.

### Search and filters
- Live, debounced search over title and description from the top bar.
- Filter by status, priority, category and due-date range on list pages.

### Dashboard
- Five clickable stat cards: Total, Completed, In Progress, Overdue, Due Today. Each opens the matching page (Overdue opens the overdue-only view).
- Three charts (Recharts): tasks by priority (donut), tasks completed per day for the last 7 days (area chart) and tasks by status (bars).
- **Today's Focus:** today's and overdue tasks with quick-complete checkboxes, and a progress ring ("2 of 3 tasks done today").
- Numbers come from the API and refresh as you work.

### Notifications and email
- A bell in the top bar with an unread count, a dropdown with relative times ("5 min ago"), mark as read, mark all as read, and a click-through to the task. It polls every 30 seconds and shows a toast when something new arrives.
- Branded, responsive HTML emails (with plain-text versions): task reminder, overdue alert and daily summary grouped by priority.
- Settings include a **Send test email** button that sends a real message and explains what to fix if it cannot.

### Settings
- Profile (name, read-only email, avatar), change password.
- Timezone (default `Asia/Kolkata`) and light / dark theme, saved to your account.
- Email reminders on/off, daily summary on/off and its time.

### Design and accessibility
- A restrained, business-style design system (neutral surfaces, one blue accent, Inter typeface, flat cards) with light and dark themes, fully responsive (the sidebar becomes a drawer on mobile).
- Loading skeletons, friendly empty states, optimistic updates with automatic rollback on errors, toasts and confirmation dialogs.
- Keyboard support: skip link, arrow-key navigation in menus, focus trapping and restoring in dialogs, labelled form controls, and a React error boundary so one broken screen never blanks the app.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router, Recharts, lucide-react, `@dnd-kit`, `chrono-node` |
| Backend | Node.js, Express |
| Database | SQLite. Local: Node's built-in `node:sqlite` (a single file). Production: hosted SQLite on [Turso](https://turso.tech) via `@libsql/client` |
| Auth | bcrypt password hashing, JWT (7-day expiry) |
| Email and jobs | `nodemailer` (SMTP), `node-cron` (runs every minute inside the server) |
| Hardening | `helmet`, `express-rate-limit`, CORS allow-list, input sanitising |

## How it works

```
┌──────────────────────────┐        HTTPS / JSON         ┌──────────────────────────────────────┐
│  React app (Vite build)  │  ───────────────────────▶   │  Express API                         │
│                          │   Authorization: Bearer JWT │   routes: auth, tasks, stats,        │
│  one in-memory task      │  ◀───────────────────────   │           notifications, user        │
│  store, optimistic UI    │                             │   services: email, scheduler, ...    │
└──────────────────────────┘                             │          │                           │
                                                         │          ▼                           │
                                                         │   SQLite (file locally, Turso online)│
                                                         │          ▲                           │
                                                         │   node-cron, every minute ───────────┼──▶ SMTP (Gmail)
                                                         └──────────────────────────────────────┘
```

- In development the Vite dev server (port 5173) proxies `/api` to the Express server (port 5000). In production the Express server also serves the built web app, so there is **one process and one address**.
- The client loads the user's tasks once and derives every page from that single store, so a change made anywhere appears everywhere instantly. The server stays the source of truth: after risky operations the client re-syncs.
- All times are stored as UTC. "Today" and daily summaries are calculated in each user's own timezone.

---

## Getting started (Windows)

### 1. Install Node.js
Download the **LTS** version from <https://nodejs.org> (**Node 22.13 or newer**; 22 or 24 recommended), run the installer, then open a **new** Command Prompt and check:

```
node -v
npm -v
```

> TaskMe uses one package with native code (`bcrypt`). It ships ready-made Windows binaries for current LTS versions of Node. If you see "No prebuilt binaries found" see [Troubleshooting](#troubleshooting).

### 2. Get the code and install
Use a folder **outside OneDrive** (for example `C:\Projects`), because OneDrive tries to sync the thousands of files that `npm install` creates.

```
git clone https://github.com/riddhisc/Task-Manager.git C:\Projects\Task-Manager
cd /d C:\Projects\Task-Manager
npm run install:all
```

### 3. Create your settings file

```
copy server\.env.example server\.env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
notepad server\.env
```

Paste the long random line after `JWT_SECRET=`. For email, either fill in the Gmail lines (see the next section) or leave `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM` empty: TaskMe then still works, creates in-app notifications, and prints the emails it would have sent in the console.

### 4. (Optional) Add demo data

```
npm run seed
```

Creates `demo@taskme.com` / `demo1234` with about 12 sample tasks (overdue, due today and upcoming). Running it again resets the demo user. This is for trying the app on your own computer only: do not run it against a server that other people can reach.

### 5. Run it

**Development** (two processes with hot reload):

```
npm run dev
```

Open <http://localhost:5173>. The API runs on <http://localhost:5000>.

**Single-process mode** (what you would leave running all day, or deploy):

```
npm run build
npm start
```

Open <http://localhost:5000>. In this mode set `CLIENT_URL=http://localhost:5000` in `server\.env` so links in emails open the right address.

Stop either with `Ctrl + C`. Your data lives in `server\taskme.db`: back that file up.

---

## Email reminders with Gmail

Gmail does not accept your normal password for apps. You need an **App Password**, which requires 2-Step Verification.

1. Open <https://myaccount.google.com/security> and turn on **2-Step Verification**.
2. Open <https://myaccount.google.com/apppasswords>, name it `TaskMe` and click **Create**. (If you cannot find the page, search for "App passwords" in your Google Account.)
3. Copy the **16-character password** (you only see it once; spaces do not matter).
4. Put it in `server\.env`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourname@gmail.com
SMTP_PASS=abcdefghijklmnop
EMAIL_FROM=TaskMe <yourname@gmail.com>
```

5. Restart the server. The console should say `Email enabled: smtp.gmail.com:587` and `Email: SMTP login verified.`
6. In the app: **Settings → Notifications → Send test email**.

> If "App passwords" is missing, 2-Step Verification is off, your account only uses security keys or Advanced Protection, or a work/school administrator disabled it. Example values copied from `.env.example` are treated as "not configured", so a half-filled file never causes failed logins.

---

## Configuration

All settings live in `server/.env` (copy from `server/.env.example`).

| Variable | Meaning | Default / example |
| --- | --- | --- |
| `PORT` | Port the server listens on | `5000` |
| `JWT_SECRET` | Secret that signs logins. **Required.** A missing one stops the server; a placeholder or short one prints a warning (an error when `NODE_ENV=production`) | long random string |
| `CLIENT_URL` | Address of the web app (CORS allow-list and links in emails) | `http://localhost:5173` (dev) or `http://localhost:5000` |
| `SMTP_HOST`, `SMTP_PORT` | Mail server | `smtp.gmail.com`, `587` |
| `SMTP_USER`, `SMTP_PASS` | Mail login (Gmail: an App Password) | |
| `EMAIL_FROM` | "From" address | `TaskMe <you@gmail.com>` |
| `NODE_ENV` | `production` makes a weak `JWT_SECRET` a hard error and enables proxy trust | |
| `TURSO_DATABASE_URL` | Address of the hosted database (starts with `libsql://`). **Set this in production** so accounts and tasks are kept. When it is empty the app uses the local file below | |
| `TURSO_AUTH_TOKEN` | Access token for that database | |
| `DB_FILE` | Path of the local SQLite file (used only when `TURSO_DATABASE_URL` is empty) | `server/taskme.db` |
| `TRUST_PROXY` | Number of reverse-proxy hops in front of the server | `1` in production |
| `ALLOW_SIGNUP` | `false` turns off public sign-ups | enabled |
| `DEMO_MODE` | `true` makes this a single shared sandbox: the demo account is re-created on every start, real email and password changes are disabled, and each user is capped at 100 tasks. **Leave it off** for a real app with sign-ups | off |
| `DISABLE_SCHEDULER` | `true` turns off the reminder scheduler | enabled |

## Scripts

| Command | Where | What it does |
| --- | --- | --- |
| `npm run install:all` | root | Installs root, server and client dependencies |
| `npm run dev` | root | Starts the API and the Vite dev server together |
| `npm run server` / `npm run client` | root | Starts only one of them |
| `npm run build` | root | Installs dependencies and builds the web app into `client/dist` |
| `npm start` | root | Starts the server (serves the built web app if `client/dist` exists) |
| `npm run seed` | root | Creates the demo user and sample tasks |
| `npm test` | root | HTTP API tests on a temporary database |
| `npm run test:scheduler` | root | Scheduler, email and recurrence tests (no email is sent) |

---

## Reminders, overdue alerts and the daily summary

A scheduler runs inside the server **every minute**, so the server must be running for emails to go out. After a restart it catches up immediately; items missed within the last 7 days are still delivered.

| What | When it fires | Result |
| --- | --- | --- |
| **Task reminder** | `reminder_at` has passed and the task is not done or deleted | Email "Time to complete: *title*" and an in-app notification |
| **Overdue alert** | `due_at` has passed and the task is still open (once per task) | Email "Overdue: *title*" and an in-app notification |
| **Daily summary** | The user's chosen time, in the user's timezone, once per day | Email with today's and overdue tasks grouped by priority; skipped when empty |

Design details:

- **Never sent twice.** A reminder is marked as sent *before* the email goes out (and only if it was still unsent), so overlapping runs and restarts cannot duplicate it.
- **Failures are retried.** If sending fails, the next minute tries again, up to 3 attempts. After that the in-app notification is still created and the error is logged. A mail problem never crashes the server.
- **Email reminders off:** no email, but you still get the in-app notification.
- **No back-to-back emails:** if a reminder email went out in the last 10 minutes (for example with "At due time"), the overdue alert waits.
- **Editing re-arms alerts:** changing the reminder time lets it fire again; changing the due time lets the overdue alert fire again. Saving unchanged values does not.
- **Repeating tasks:** the next occurrence starts with fresh reminder and overdue state.
- **Daily summary window:** sent within an hour of the chosen time, so a server that was off at 08:00 does not send a stale "good morning" at 14:00.
- **No SMTP configured:** the emails are logged as `DRY RUN` and notifications are still created.

---

## API reference

All endpoints except auth and health require `Authorization: Bearer <token>`. Errors are JSON: `{ "error": "message" }`.

### Auth
| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/auth/signup` | Create an account (`name`, `email`, `password`, optional `timezone`) |
| POST | `/api/auth/login` | Returns `{ token, user }` |
| GET | `/api/auth/me` | Current user |

### Tasks
| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/tasks` | List tasks. Query: `view` (`today`, `upcoming`, `overdue`, `all`, `trash`), `status`, `priority`, `category`, `search`, `dueFrom`, `dueTo` |
| POST | `/api/tasks` | Create |
| PUT | `/api/tasks/:id` | Update (only the fields you send) |
| PATCH | `/api/tasks/:id/status` | Change status; completing a repeating task creates the next occurrence |
| PATCH | `/api/tasks/:id/reorder` | Move within or between Kanban columns (`position`, optional `status`) |
| DELETE | `/api/tasks/:id` | Move to Trash |
| POST | `/api/tasks/:id/restore` | Restore from Trash |
| DELETE | `/api/tasks/:id/permanent` | Delete permanently (only from Trash) |

### Stats, notifications, user
| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/stats` | Totals, counts by status and priority, overdue, due today, completed per day for 7 days |
| GET | `/api/notifications` | Newest first, with `unread_count` (`?unread=true` to filter) |
| PATCH | `/api/notifications/:id/read` | Mark one as read |
| PATCH | `/api/notifications/read-all` | Mark all as read |
| GET / PUT | `/api/user/profile` | Read or update name, timezone, theme and notification settings |
| PUT | `/api/user/password` | Change password (`current_password`, `new_password`) |
| POST | `/api/user/test-email` | Send a real test email (503 if SMTP is not configured, 502 if sending fails) |
| GET | `/api/health` | Health check |

---

## Data model

**users** — `id`, `name`, `email` (unique), `password_hash`, `timezone` (default `Asia/Kolkata`), `email_reminders_enabled`, `daily_summary_enabled`, `daily_summary_time` (default `08:00`), `theme`, `created_at`, plus summary bookkeeping (`last_summary_date`, `summary_attempts`, `summary_attempt_day`).

**tasks** — `id`, `user_id`, `title`, `description`, `status` (`todo` | `in_progress` | `done`), `priority` (`high` | `medium` | `low`), `category`, `due_at`, `reminder_at`, `repeat` (`none` | `daily` | `weekdays` | `weekly`), `position` (Kanban order), `completed_at`, `deleted_at` (set while in Trash), `created_at`, `updated_at`, plus alert bookkeeping (`reminder_sent`, `reminder_sent_at`, `reminder_attempts`, `overdue_sent`, `overdue_attempts`).

**notifications** — `id`, `user_id`, `task_id`, `message`, `is_read`, `created_at`.

The schema is created automatically and older databases are upgraded in place on start (new columns are added; data is kept).

---

## Project structure

```
Task-Manager/
├── package.json              root scripts (dev, build, start, seed, test)
├── deploy/                   optional server setup scripts (see Deployment)
├── server/
│   ├── .env.example          copy to .env
│   ├── test.js               HTTP API tests
│   ├── test-scheduler.js     scheduler / email / recurrence tests
│   └── src/
│       ├── index.js          starts the API, email status check and scheduler
│       ├── app.js            Express app: helmet, CORS, rate limits, routes, static client
│       ├── db.js             schema + automatic migrations
│       ├── seed.js           demo data
│       ├── routes/           auth, tasks, stats, notifications, user
│       ├── services/         email, emailTemplates, scheduler, recurrence, rearm, notifications
│       ├── middleware/       JWT auth
│       └── utils/            validation, timezone helpers, security helpers
└── client/
    └── src/
        ├── pages/            Dashboard, Today/Upcoming/All/status pages, Kanban, Trash,
        │                     Notifications, Settings, Login, Signup
        ├── components/       ui (design system), layout, tasks, dashboard, notifications, ErrorBoundary
        ├── context/          auth, theme, toasts, confirm dialogs, tasks store, notifications
        └── lib/              API client, date/time helpers, quick-add parser, task utilities
```

---

## Security

- Passwords are hashed with bcrypt. Logins use JWTs that expire after 7 days.
- `helmet` security headers (including a Content-Security-Policy), CORS limited to `CLIENT_URL`, request bodies limited to 100 KB.
- Rate limits per IP (kept in memory, reset on restart): 20 failed logins and 10 failed password changes per 15 minutes, 10 sign-ups per hour, 5 test emails per 10 minutes, 1000 API requests per 15 minutes.
- Every field is validated; request bodies are stripped of control characters and prototype-pollution keys; all SQL uses prepared statements; every dynamic value in an email is HTML-escaped.
- Every task, notification and statistic query is scoped to the signed-in user.
- Keep `server/.env` private. It is excluded by `.gitignore`; never commit it.

## Testing

```
npm test                  # HTTP API tests: starts its own server on a temporary database
npm run test:scheduler    # scheduler, email templates, retries, summaries, recurrence, migration
```

`npm test` covers auth, tasks, stats, notifications, profile, password change, the test-email endpoint, security headers, input sanitising and rate limiting. `npm run test:scheduler` runs the real scheduler and email code against a real SQLite database with a fake mail sender, so no email account is needed and nothing is sent.

---

## Deployment

TaskMe deploys as **one Node service**: the server serves the built web app, so there is a single process and a single address.

What the host must provide:

- an **always-on** process (the scheduler runs every minute), and
- **durable storage**: either a persistent disk for the SQLite file (`DB_FILE=/data/taskme.db`), or a hosted database (`TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`). Hosts with a throw-away disk (Render's free tier, for example) need the hosted database, otherwise every restart deletes all users.

Serverless platforms (Vercel, Netlify functions) do not fit the always-on requirement.

| Setting | Value |
| --- | --- |
| Build command | `npm install && npm run build` |
| Start command | `npm start` |
| Storage | `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` (or a persistent disk plus `DB_FILE`) |
| Variables | `NODE_ENV=production`, `JWT_SECRET`, `CLIENT_URL=https://<your address>`, the storage values above, the `SMTP_*` and `EMAIL_FROM` values |

Sign-ups are open by default. If you want a private instance, create your own account first and then set `ALLOW_SIGNUP=false`. Do not run `npm run seed` on a public server.

The [`deploy/`](deploy) folder contains `oracle-setup.sh` and `update.sh`: a script that installs Node, builds the app, runs it as a systemd service, sets up HTTPS with Caddy and adds a daily database backup on a fresh Ubuntu server (for example an Oracle Cloud "Always Free" VM). Treat it as a starting point and read it before running it.

---

## Deploying on Render (free, with saved accounts)

Render's free web service costs nothing and needs no card, but it has two properties you have to design around: it **sleeps after 15 minutes without visitors** (waking takes up to about a minute), and its **disk is wiped on every restart or deploy**. TaskMe handles both:

- **Accounts and tasks live in a free hosted database (Turso)**, not on Render's disk, so nothing is lost when the server restarts.
- **The login page does not mention sleeping.** The page quietly contacts the server in the background and retries while it wakes. An optional keep-alive ping (step 6) stops it sleeping at all.

### 1. Create the free database (Turso)

1. Sign up at <https://turso.tech> (GitHub login works).
2. Create a database. Pick the location closest to your Render region.
3. Open the database and copy its URL (it starts with `libsql://`), then create an access token for it and copy that too. Keep the token private.

### 2. Create the Render service

1. Push the project to GitHub.
2. Sign up at <https://render.com> with your GitHub account.
3. **New → Web Service**, choose your repository, then set:

   | Setting | Value |
   | --- | --- |
   | Region | the one closest to your viewers (Singapore for India) |
   | Branch | `master` |
   | Runtime | Node |
   | Build command | `npm install && npm run build` |
   | Start command | `npm start` |
   | Instance type | **Free** |
   | Health check path (Advanced) | `/api/health` |

4. Add these environment variables:

   | Key | Value |
   | --- | --- |
   | `NODE_VERSION` | `22` |
   | `NODE_ENV` | `production` |
   | `TURSO_DATABASE_URL` | the `libsql://...` address from step 1 |
   | `TURSO_AUTH_TOKEN` | the token from step 1 |
   | `JWT_SECRET` | a long random string (see section 3 of Getting started). Keep it the same between deploys, or everyone is logged out |
   | `TRUST_PROXY` | `1` |

   Do **not** set `DEMO_MODE`, and do not set `ALLOW_SIGNUP=false`: those turn the site into a single shared demo account with no sign-up.

5. Click **Create Web Service**. Your link is `https://<service-name>.onrender.com`. The start-up log prints `Storage: hosted database (...)` when the database is connected.

### 3. Optional: stop it sleeping

Free services sleep after 15 minutes. Either:

- create a free account at <https://uptimerobot.com> and add an **HTTP(s) monitor** for `https://<service-name>.onrender.com/api/health` with a 5-minute interval, or
- use the included GitHub Action (`.github/workflows/keep-alive.yml`). It pings the server every few minutes. Set a repository variable `APP_URL` to your service address, or edit the default in the file. GitHub pauses scheduled workflows in repositories with no activity for 60 days.

One always-awake service uses about 744 of Render's 750 free hours per month.

Good to know:

- If Turso is not configured, the server still starts but prints a loud warning, because accounts would then be stored on a disk that Render erases.
- Existing data from an older SQLite file is not moved over automatically. Sign-ups made while the app used Render's disk were already lost on each restart.
- Free-tier rules change. Check Render's and Turso's pricing pages if something stops working.
- The repository also contains a `render.yaml` with the same settings.

---

## Troubleshooting

**`'node' is not recognized`** — Node.js is not installed, or the window was opened before installing. Install the LTS version and open a **new** terminal.

**`npm install` fails on `bcrypt` ("No prebuilt binaries found", node-gyp, Visual Studio errors)** — your Node version has no ready-made binary. Install the **LTS** version of Node, delete the `node_modules` folders and run `npm run install:all` again. As a last resort install "Desktop development with C++" (including the MSVC toolset) from the Visual Studio Build Tools.

**PowerShell says scripts are disabled** — run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use Command Prompt.

**`JWT_SECRET is not set`** — create `server\.env` from the example and set `JWT_SECRET`.

**`Port 5000 is already in use`** — close the other program, or change `PORT` in `server\.env` and the proxy target in `client\vite.config.js`.

**"Cannot reach the server"** — the API is not running or crashed; read the server terminal. Start it with `npm run dev` (or `npm start`) from the project root.

**A CORS error in the browser console** — `CLIENT_URL` must match the address in your browser exactly. Restart after changing it.

**"Too many failed login attempts"** — wait a few minutes or restart the server.

**Send test email says "Email is not configured"** — `SMTP_HOST`, `SMTP_USER` or `SMTP_PASS` is empty or still contains the example values, or the server was not restarted after editing `.env`.

**Gmail "rejected the login" / error 535** — use the 16-character App Password, not your normal password; 2-Step Verification must be on; `SMTP_USER` must be the full Gmail address.

**"Could not connect to the mail server"** — check `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, your connection, and that a firewall is not blocking port 587.

**Reminders do not arrive** — check that the server is running, the task has a reminder time that has passed (and is not done or in Trash), email reminders are on in Settings, and the console shows `[scheduler]` lines. Reminders older than 7 days are ignored. Check spam for the first email.

**Times look wrong by a few hours** — set your timezone in **Settings → Preferences**.

**Start over** — stop the server, delete `server\taskme.db` (and `taskme.db-wal`, `taskme.db-shm` if present), then sign up again or run `npm run seed`.

---

## Known limitations and ideas

Limitations:

- The scheduler runs inside the single server process, and SQLite allows one writer at a time. The free Turso database is a network hop away, so each request is a little slower than the local file. That suits one person or a small group, not a large multi-server deployment.
- There is no "forgot password" email flow and no email verification.
- Notifications use 30-second polling rather than live push.
- Rate limits are kept in memory and reset when the server restarts.
- Quick add understands English date phrases.

Ideas for the future:

- Password reset by email, and email verification.
- Sub-tasks, labels with colours, and file attachments.
- CSV / JSON export and import.
- Installable PWA with push notifications.
- A Docker setup.
