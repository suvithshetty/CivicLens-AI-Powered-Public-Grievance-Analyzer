# CivicLens – System Architecture

## High-level architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              FRONTEND (React + Vite)                         │
│  Landing │ Report │ Community │ My complaints │ Profile │ Admin │ Worker     │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │ REST + JWT (HttpOnly cookie)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         BACKEND (Node.js + Express)                          │
│  /api/auth  │ /api/users  │ /api/issues  │ /api/community  │ /api/workers   │
│  /api/uploads (static)  │  /api/predict-upload (ML category)                  │
└──────────────┬────────────────────────────┬────────────────────────────────┘
               │                            │
               ▼                            ▼
┌──────────────────────────┐    ┌────────────────────────────────────────────┐
│   MongoDB                │    │   ML (Python)                               │
│   Users, Issues          │    │   predict.py (Keras image → category)       │
│   (assignedTo, auditLog, │    │   Priority fusion: text keywords + image   │
│    completionProof)     │    │   severity in Node                           │
└──────────────────────────┘    └────────────────────────────────────────────┘
```

## User roles and flows

| Role     | Capabilities |
|----------|---------------|
| **Citizen** | Sign up, report issues (image + title + description + location), view community feed, own complaints, profile. |
| **Admin**   | All issues list with filters (status, priority, category, location), AI priority score, **Assign Job** with auto-suggested workers (location + skill), set priority/status, delete, resolve. |
| **Worker**  | View **assigned tasks** only, Mark **In Progress**, **Complete** with proof image + notes; reporter and admin notified on completion. |

## AI priority system

- **On report create:**  
  - **Text:** Keyword-based priority (Urgent / High / Medium / Low) from title + description.  
  - **Image:** If present, Keras model predicts category; each class has a severity weight (e.g. open_manhole 0.95, potholes 0.85).  
  - **Fusion:** `priorityScore` (0–1) = `0.6 * textScore + 0.4 * imageScore`.  
- **Stored:** `priority`, `priorityOrder`, `priorityScore` on each issue for sorting and admin display.

## Worker assignment logic

- **Worker profile:** `assignedAreas` (e.g. ["JP Nagar", "BTM"]), `skillType` (Roads, Electrical, Sanitation, Streetlight, Infrastructure, General).  
- **Suggest workers:** For an issue, backend returns workers scored by: (1) location keyword match (issue location vs `assignedAreas`), (2) category ↔ skillType match.  
- **Assign:** Admin confirms; system sets `assignedTo`, status = Assigned, audit log, and emails reporter.

## Completion flow and notifications

1. Worker marks task **In Progress** (PATCH status).  
2. Worker submits **Complete** with optional proof image + notes (POST `/api/issues/:id/complete`).  
3. Backend sets `completionProof`, `completedAt`, status = Completed, audit log.  
4. **Reporter:** Email + in-app notification (issue completed).  
5. **Admin:** In-app notification for all admins (issue completed).  
6. Full audit trail: `auditLog` on Issue; admins see updated status and completion proof in dashboard.

## Folder structure (relevant)

```
CivicLensFinalProject/
├── backend/
│   ├── config/          # DB connection
│   ├── middleware/       # auth (protect, restrictTo), validate
│   ├── models/           # User, Issue
│   ├── routes/           # auth, users, issues, community, workers
│   ├── utils/            # mailer (resolved, assigned, completed)
│   ├── scripts/          # create-admin.js, create-worker.js
│   ├── uploads/          # issue + completion proof images
│   ├── server.js
│   └── .env
├── frontend/
│   └── src/
│       ├── components/   # AppShell, RequireAuth, RequireAdmin, RequireWorker, …
│       ├── context/      # AuthContext
│       ├── pages/        # Landing, Report, Community, MyComplaints, Profile, Admin, Worker
│       └── App.jsx
├── ml/
│   ├── predict.py       # Keras image → category
│   ├── predictHelper.js # Node spawn bridge
│   ├── train.py
│   └── saved_model/
└── docs/
    ├── ARCHITECTURE.md   # this file
    └── API.md            # API endpoints
```
