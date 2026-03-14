# CivicLens Backend

Express API with **MongoDB**, **JWT (HttpOnly cookies)**, **RBAC**, and **ML-powered issue reporting**.

## Prerequisites

- Node.js 18+
- **MongoDB** (local or Atlas)
- Trained model in `../ml/saved_model/` (run `python train.py` in the `ml` folder first)
- Python on PATH (or `PYTHON_CMD=py` on Windows)

## Setup

1. Copy env and set values:

```bash
cp .env.example .env
```

Edit `.env`:

- `MONGO_URI` — e.g. `mongodb://localhost:27017/civiclens`
- `JWT_SECRET` — long random string for signing tokens

2. Install and run:

```bash
cd backend
npm install
npm start
```

Server runs at **http://localhost:3001**. Frontend must use `credentials: 'include'` so cookies are sent.

---

## Auth (JWT in HttpOnly cookie)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/signup` | No | Body: `{ name, email, password }`. Sets cookie. |
| POST | `/api/auth/login` | No | Body: `{ email, password }`. Sets cookie. |
| POST | `/api/auth/logout` | No | Clears cookie. |
| GET | `/api/auth/me` | Yes | Returns current user. |

Cookie name: `civiclens_token`. SameSite, HttpOnly, 7-day max age.

---

## Issues (CRUD + RBAC)

All issue routes require **auth** (cookie).

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/api/issues` | citizen / admin | List issues (paginated). Citizen: own only. Admin: all, **sorted by priority (Urgent first)** then date. Query: `?status=`, `?category=`, `?priority=`, `?page=`, `?limit=` (default limit 20, max 100). Response: `{ issues, total, page, limit, totalPages }`. |
| GET | `/api/issues/:id` | owner / admin | Single issue. |
| POST | `/api/issues` | citizen | Create. Body (multipart): `title`, `description`, `category`, `location`, optional `latitude`, `longitude`, optional `image`. If `image` sent and no `category`, ML suggests category. |
| PATCH | `/api/issues/:id` | owner | Update title, description, category, location, latitude, longitude (not status or priority). |
| PATCH | `/api/issues/:id/status` | **admin** | Body: `{ status }` — `Pending` \| `In Progress` \| `Resolved`. |
| PATCH | `/api/issues/:id/priority` | **admin** | Body: `{ priority }` — `Low` \| `Medium` \| `High` \| `Urgent`. Resolve issues by priority. |
| DELETE | `/api/issues/:id` | **admin** | Delete issue. |
| POST | `/api/issues/:id/support` | citizen | Toggle support (upvote). |

Categories: `Sanitation`, `Roads`, `Infrastructure`, `Streetlight`, `Normal`, `Other`. Priorities: `Low`, `Medium`, `High`, `Urgent` (default `Medium`).

---

## Predict only (no auth)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/predict-upload` | Multipart field `image`. Returns `suggestedCategory`, `confidence`, `top_k`. |

---

## Creating an admin user

1. **Sign up** in the app with the email you want as admin.
2. From the `backend` folder, run:

```bash
npm run create-admin -- admin@example.com
```

Or with env: `ADMIN_EMAIL=admin@example.com npm run create-admin`

The user must already exist. Then log in as that user to see "All issues" and use the status dropdown and Delete button.

---

## GET /api/health

Returns `{ "status": "ok" }`.

---

## Production

- **Helmet** sets security headers (X-Content-Type-Options, X-Frame-Options, etc.).
- **Rate limiting:** login/signup 20 requests per 15 minutes per IP; predict-upload 30 per minute per IP.
- Set `NODE_ENV=production` and a strong `JWT_SECRET`. Use a production MongoDB URI and, if needed, restrict CORS `origin` in `server.js`.

**Validation (express-validator):** Signup/login (email, password length), issue create/update (title, description length; category/status enums), and list query params (status, category) are validated; invalid input returns 400 with a single error message.

**Logging:** Morgan logs each request (dev format in development, combined in production).
