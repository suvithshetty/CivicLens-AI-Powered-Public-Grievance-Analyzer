# CivicLens

Community-driven civic issue reporting with **AI priority scoring**, **worker assignment**, **ML-powered category suggestion**, **MongoDB**, **JWT (HttpOnly cookies)**, and **role-based access control** (Admin, Citizen, Worker).

## Stack

- **Frontend:** React (Vite) + Tailwind CSS  
- **Backend:** Node.js, Express  
- **Database:** MongoDB  
- **Auth:** JWT in HttpOnly cookies  
- **ML:** TensorFlow (Keras) image classifier for category; **priority fusion** (text keywords + image severity) for AI priority score

## Quick start

**Run both backend and frontend together (recommended):** from the project root run `npm run dev`. The frontend (port 5173) proxies `/api` to the backend (port 3001). **Use the app at http://localhost:5173** so the proxy works. If you see "Backend returned an invalid response", the backend is not running or not reachable — see **Troubleshooting** below.

1. **MongoDB**  
   Run MongoDB locally or use Atlas. Set `MONGO_URI` in backend `.env`.

2. **Backend**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env: MONGO_URI, JWT_SECRET
   npm install
   npm start
   ```
   API: http://localhost:3001

3. **ML model** (for category suggestion and create-issue)
   ```bash
   cd ml
   pip install -r requirements.txt
   python train.py
   ```
   Ensure Python is on PATH when the backend runs.

4. **Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   App: http://localhost:5173

### Troubleshooting: "Backend returned an invalid response"

- **Backend must be running** when you use the app. From project root: `npm run dev` (starts both). Or in one terminal: `cd backend && npm start`; in another: `cd frontend && npm run dev`.
- **Open the app at http://localhost:5173** (not a different port or `file://`). Only the Vite dev server on 5173 proxies `/api` to the backend.
- **Check backend:** open http://localhost:3001/api/health — you should see `{"status":"ok"}`. If that page doesn’t load, the backend isn’t running.
- **Port already in use:** If you see `EADDRINUSE` for 3001 or 5173, stop any other terminal running the backend or frontend, or close the app using that port, then run `npm run dev` again.
- **Node.js version:** The frontend (Vite 7) works best on Node 20.19+ or 22.12+. If you see a Node version warning, the app may still run; for full compatibility, upgrade Node from [nodejs.org](https://nodejs.org/).

## User roles and flow

- **Citizen** — Sign up, report issues (image + title + description + location). AI priority (High/Medium/Low) and optional ML category from image. My issues, community feed, profile.
- **Admin** — All issues with filters (status: New / Assigned / In Progress / Completed, priority, category, location). **Assign Job** with auto-suggested workers (location + skill). Update priority/status, delete. AI priority score shown per issue.
- **Worker** — **My tasks** (assigned only): Mark **In Progress**, **Complete** with proof image + notes. Reporter (and admin) notified on completion.

## Email notification service (SMTP)

The **system** sends email; citizens do not send emails. Backend uses SMTP (e.g. Gmail) configured in `backend/.env`:

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `APP_NAME`

Emails are triggered automatically:

1. **After complaint registration** — Acknowledgment with reference number and category.
2. **After complaint resolution** — Grievance closed notice.
3. **When SLA deadline exceeded** — Backend scheduler (every 15 min) finds overdue grievances and sends one-time notice to the reporter.

All emails use an official civic/municipal tone. Citizen preference `emailNotifications` (Profile) can disable emails for that user.

## Workers setup

1. User signs up as usual.
2. Promote to worker (and set areas/skill):
   ```bash
   cd backend
   node scripts/create-worker.js user@email.com "JP Nagar" "BTM" --skill=Sanitation
   # Or: WORKER_EMAIL=u@x.com WORKER_AREAS=JP Nagar,BTM WORKER_SKILL=Roads node scripts/create-worker.js
   ```
3. Admin assigns issues to workers from the Admin dashboard (**Assign Job** → suggested workers by location + category).

## New features (full list)

- **Search** — Community and Admin: search by title, description, location (query param `q`).
- **Issue detail page** — `/issue/:id`: full issue, map (if coords), comments, flag.
- **Comments** — Owner, assigned worker, or admin can add comments; reporter/worker get in-app notification.
- **In-app notifications** — Bell icon in header; assigned, completed, comment; mark read; poll every 60s.
- **Dark mode** — Toggle in header; preference stored in localStorage.
- **Profile stats** — Reported count, resolved count, resolution rate; email notification toggle.
- **Duplicate detection** — On Report, similar issues (title/area) shown before submit.
- **Flag issue** — Report abuse on issue detail; admin can see flagged count.
- **Admin: Export CSV** — Download issues with current filters.
- **Admin: Bulk actions** — Select issues, set status or assign worker in one go.
- **Admin: Users tab** — List all users, deactivate/activate (login blocked when deactivated).
- **Email preferences** — Profile: turn off email notifications for assigned/completed.
- **PWA** — `manifest.json` for install prompt (icons/offline can be extended).

## Folders and docs

| Folder | Purpose |
|--------|--------|
| `backend/` | Express API, auth, issues CRUD, workers, assign, ML predict |
| `frontend/` | React app (Report, Community, Admin, **Worker** dashboard) |
| `ml/` | Train model, predict script |
| `docs/` | **ARCHITECTURE.md**, **API.md**, **DATABASE.md** |

See `backend/README.md`, `frontend/README.md`, `ml/README.md`, and `docs/ARCHITECTURE.md` for details.
