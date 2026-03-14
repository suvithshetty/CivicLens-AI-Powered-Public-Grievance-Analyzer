# CivicLens – Project Goal Alignment

This document maps the **project goal specification** to the current implementation.

---

## 1. User Roles ✅

| Spec | Implementation |
|------|-----------------|
| Admin | `User.role === 'admin'` — full dashboard, assign, filters, export, analytics |
| User (Citizen) | `User.role === 'citizen'` — report issues, community, my complaints, profile |
| Worker (Field Staff) | `User.role === 'worker'` — worker portal: tasks in assigned areas, mark in progress, complete with proof |

---

## 2. User Portal ✅

| Requirement | Implementation |
|-------------|----------------|
| Upload image | `POST /api/issues` multipart `image`; stored in `backend/uploads/`; `Issue.imagePath` |
| Problem title | `Issue.title` (required) |
| Detailed description | `Issue.description` (required) |
| Location (manual or auto) | Manual: area dropdown (10 areas) + landmark, pincode, district; Auto: GPS, map picker; `Issue.location*`, `latitude`, `longitude` |
| All data stored in DB | MongoDB `Issue` model; timestamps; audit trail |
| Validation & clean UI | express-validator on backend; required fields and area dropdown on frontend `Report.jsx` |

---

## 3. AI-Based Priority System ✅

| Spec | Implementation |
|------|----------------|
| Image + text input | Image: Keras (MobileNetV2) in `ml/predict.py` → category + severity weight. Text: keyword-based in `backend/routes/issues.js` (`inferPriorityFromText`) |
| Auto-classify High/Medium/Low | `priority` enum: Low, Medium, High, Urgent; `priorityOrder` for sorting |
| Fusion of image + text | `priorityScore` (0–1) = 0.6×textScore + 0.4×imageScore in `computePriorityScore()` |
| Dataset / training | `ml/train.py` uses `civic-issue-dataset`; saved model in `ml/saved_model/` |

*Note: Spec suggests ResNet/EfficientNet/ViT and BERT; current stack uses MobileNetV2 and keyword NLP for faster iteration. Architecture supports swapping in heavier models later.*

---

## 4. Admin Dashboard ✅

| Requirement | Implementation |
|-------------|----------------|
| All issues in structured table | `Admin.jsx` + GET `/api/issues` (admin sees all) |
| Filters: Priority, Location, Status | Query params `status`, `category`, `priority`, `location`, `q`; Admin UI filter controls |
| AI-generated priority score | `Issue.priorityScore` displayed in admin table |
| Assign Job button | Assign modal with worker dropdown; PATCH `/api/issues/:id/assign` |
| Auto-suggest workers | GET `/api/issues/:id/suggest-workers` — location keyword + category/skill match |

---

## 5. Smart Worker Assignment ✅

| Requirement | Implementation |
|-------------|----------------|
| Worker DB: Name, Assigned Areas, Skill Type | `User`: `name`, `assignedAreas[]`, `skillType` (Roads, Electrical, Sanitation, Streetlight, Infrastructure, General) |
| Location keyword matching | `suggest-workers` scores by `locationArea` / location text vs `assignedAreas` |
| Problem category → skill | `categoryToSkill` maps Issue category to preferred `skillType`; workers with matching skill ranked higher |
| Auto-assign after admin confirmation | Admin selects worker and clicks Assign; backend sets `assignedTo`, status = Assigned, notifies worker by email |

---

## 6. Worker Portal ✅

| Requirement | Implementation |
|-------------|----------------|
| New / Pending / Assigned / In Progress / Completed | Worker dashboard tabs in `Worker.jsx`; tasks filtered by status |
| Each task: Image, Title, Description, Location, Priority | Issue card shows `imageUrl`, `title`, `description`, location fields, `PriorityPill` |
| Mark In Progress | PATCH `/api/issues/:id/status` { status: "In Progress" }; only for tasks **assigned to current worker** |
| Upload completed work proof (image + notes) | POST `/api/issues/:id/complete` with `proofImage` (optional) and `notes` |
| Mark Completed | Same POST complete sets status Completed and stores `completionProof` |

---

## 7. Completion Flow ✅

| Requirement | Implementation |
|-------------|----------------|
| Status → Completed | POST `/api/issues/:id/complete` or PATCH status to Completed/Resolved |
| Notify Admin | In-app notification created for **all admin users** on completion |
| Notify Reporter | Email + in-app notification to reporter |
| Full audit trail | `Issue.auditLog` (action, userId, at, details); `completionProof`, `completedAt` |

---

## 8. Tech Stack

| Spec | Implementation |
|------|----------------|
| Frontend: React (Material UI suggested) | React (Vite) + **Tailwind CSS** (clean, modern UI; MUI optional for future) |
| Backend: Node/Express or Django | **Node.js + Express** |
| Database: PostgreSQL or MongoDB | **MongoDB** |
| AI/ML: Python (TensorFlow/PyTorch + NLP) | **Python + Keras** for image; Node for text keywords and fusion |
| Image storage: S3 / Firebase | **Local disk** (`backend/uploads/`); can add S3/Firebase later |
| Auth: JWT role-based | **JWT in HttpOnly cookie**; `protect` + `restrictTo(role)` middleware |

---

## 9. Additional Features ✅

| Feature | Implementation |
|---------|----------------|
| RBAC | `RequireAuth`, `RequireAdmin`, `RequireWorker`; backend `restrictTo('admin'|'worker')` |
| Real-time status tracking | Status field + audit log; frontend refresh / notifications |
| Dashboard analytics | GET `/api/admin/stats`: by area, status, priority, category, resolution time |
| Notifications | Email (SMTP) + in-app `Notification` model; GET/PATCH `/api/notifications` |
| Clean UI/UX | Tailwind; dark mode; responsive; area dropdown and validation |

---

## 10. Code Quality ✅

| Requirement | Implementation |
|-------------|----------------|
| Modular architecture | MVC-style: routes, models, middleware, utils; frontend pages + components + context |
| Well-commented code | Route comments (e.g. GET/POST purpose); model field comments |
| Scalable folder structure | `backend/` (config, middleware, models, routes, utils, scripts), `frontend/src/`, `ml/`, `docs/` |
| API documentation | `docs/API.md`; `docs/ARCHITECTURE.md`; `docs/DATABASE.md` |
| Error handling & security | try/catch; express-validator; helmet; rate limit on auth/upload; JWT HttpOnly |

---

## Output Artifacts

- **System architecture:** `docs/ARCHITECTURE.md` (high-level diagram, roles, AI flow, completion flow, folder structure).
- **Database schema:** `docs/DATABASE.md`; models in `backend/models/` (User, Issue, Comment, Notification).
- **API endpoints:** `docs/API.md` (full list with methods, paths, and descriptions).
- **Folder structure:** See `docs/ARCHITECTURE.md` and repo root.
- **AI pipeline:** Image → `ml/predict.py` (category + severity); text → `inferPriorityFromText`; fusion in `computePriorityScore`; see `docs/ARCHITECTURE.md` § AI priority system.

---

## Summary

The codebase **matches the project goal**: roles, user portal (image + title + description + location), AI priority (image + text fusion), admin dashboard with filters and assign with worker suggestion, worker DB and assignment logic, worker portal with status tabs and completion proof, completion notifications to both admin and reporter, full audit trail, and recommended tech stack (React, Node, MongoDB, JWT, Python ML). Gaps from the original spec (Material UI, S3/Firebase, ResNet/BERT) are documented and can be added as enhancements.
