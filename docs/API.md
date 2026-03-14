# CivicLens – API Reference

Base URL: `http://localhost:3001` (or `PORT` from `.env`).  
Auth: JWT in HttpOnly cookie; send `credentials: 'include'` from frontend.

---

## Auth

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/signup` | Register; body: `name`, `email`, `password`. Sets cookie. |
| POST | `/api/auth/login` | Login; body: `email`, `password`. Sets cookie. |
| POST | `/api/auth/logout` | Clear auth cookie. |
| GET | `/api/auth/me` | Current user (protected). |

---

## Users

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/users/me` | Current user profile (protected). |
| PATCH | `/api/users/me` | Update own profile (e.g. profileLocation) (protected). |
| PATCH | `/api/users/:id` | **Admin only.** Update user: `role`, `assignedAreas`, `skillType` (worker management). |

---

## Issues

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/issues` | List issues: citizen = own, admin = all, **worker = issues in assigned areas**. Query: `status`, `category`, `priority`, `q`, `page`, `limit`. |
| GET | `/api/issues/:id` | Single issue (owner, admin, or assigned worker). |
| GET | `/api/issues/:id/suggest-workers` | **Admin only.** Suggested workers by location + category. |
| POST | `/api/issues` | Create issue (multipart: `image` optional). ML category if no category; AI priority score set. |
| PATCH | `/api/issues/:id` | Owner: update title, description, category, location. |
| PATCH | `/api/issues/:id/priority` | **Admin only.** Set `priority` (Low/Medium/High/Urgent). |
| PATCH | `/api/issues/:id/status` | **Admin:** any status. **Worker:** only if assigned; can set In Progress / Completed. When set to Completed/Resolved, reporter and admins are notified (same as complete). |
| PATCH | `/api/issues/:id/assign` | **Admin only.** Body: `workerId`. Sets assignedTo, status Assigned, notifies reporter. |
| POST | `/api/issues/:id/complete` | **Worker only.** Multipart: `proofImage` (optional), `notes`. Sets completionProof, status Completed; notifies **reporter** (email + in-app) and **all admins** (in-app). |
| POST | `/api/issues/:id/support` | Toggle upvote (protected). |
| DELETE | `/api/issues/:id` | **Admin only.** Delete issue. |

---

## Community

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/community/issues` | All issues (feed). Query: `status`, `category`, `priority`, `location`, `page`, `limit`. |

---

## Workers

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/workers` | **Admin only.** List all workers (name, email, assignedAreas, skillType). |

---

## Admin stats (analytics)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/stats` | **Admin only.** Aggregated analytics: `totalIssues`, `completedCount`, `resolutionTimeAvgHours`, `byArea`, `byStatus`, `byPriority`, `byCategory`. |

---

## Comments (under /api/issues)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/issues/:issueId/comments` | List comments (owner, assigned worker, or admin). |
| POST | `/api/issues/:issueId/comments` | Add comment; body: `body`. Creates in-app notification for reporter/assigned. |

## Notifications

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/notifications` | List for current user; query: `limit`, `unreadOnly`. Returns `notifications`, `unreadCount`. |
| PATCH | `/api/notifications/:id/read` | Mark one as read. |
| PATCH | `/api/notifications/read-all` | Mark all as read. |

## Admin (extra)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/export` | CSV export; query: `status`, `category`, `priority`, `location`, `q`, `limit`. |
| GET | `/api/admin/users` | List all users (name, email, role, deactivated). |
| PATCH | `/api/issues/bulk` | Body: `ids` (array), optional `status`, `workerId`, `priority`. |

## Other

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/issues/duplicate-check` | Query: `title`, `locationArea` → `similar` (array of issues). |
| POST | `/api/issues/:id/flag` | Flag issue (report abuse); one per user. |
| POST | `/api/predict-upload` | No auth. Multipart `image` → suggested category + confidence (rate-limited). |
| GET | `/api/uploads/*` | Static: serve uploaded issue and proof images. |
| GET | `/api/health` | Health check. |

---

## Issue payload (relevant fields)

- `title`, `description`, `category`, `location`, `locationArea`, `locationLandmark`, `locationPincode`, `locationDistrict`, `locationExactDetails`, `latitude`, `longitude`
- `priority` (Low/Medium/High/Urgent), `priorityOrder`, **`priorityScore`** (0–1, AI)
- `status`: New | Assigned | In Progress | Pending | Completed | Resolved
- `reportedBy`, **`assignedTo`**, `assignedAt`
- **`completionProof`**: `{ imagePath, notes, completedAt }`, **`completedAt`**
- **`auditLog`**: `[{ action, userId, at, details }]`
- `imageUrl` (computed), `completionProofUrl` (computed when proof exists)
