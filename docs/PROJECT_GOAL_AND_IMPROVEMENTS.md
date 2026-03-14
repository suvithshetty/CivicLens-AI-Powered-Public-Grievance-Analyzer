# CivicLens – Project Goal, Current State & Improvement Plan

This document maps your **project goals** to the **existing implementation**, lists **gaps and improvements**, and provides **architecture**, **schema**, **API**, **folder structure**, and a **sample AI priority pipeline** for production-ready integration.

---

## 1. Requirement vs Current State

| Requirement | Current State | Gap / Note |
|-------------|---------------|------------|
| **User portal: image + title + description + location** | ✅ Implemented in `frontend/src/pages/Report.jsx` and `backend/routes/issues.js`. Image optional; title/description required; location via GPS, map picker, or manual (area, landmark, pincode, district). | Minor: Backend could enforce “area or coordinates” explicitly. |
| **Store all data in DB** | ✅ Issue model stores image path, title, description, all location fields, timestamps. | — |
| **Validation and clean UI** | ✅ express-validator on backend; client validation and Tailwind UI in Report.jsx. | — |
| **AI-based priority (image + text)** | ✅ **Partially:** Text = keyword-based (Urgent/High/Medium/Low) in `inferPriorityFromText`. Image = Keras category → severity weight. Fusion: `priorityScore = 0.6*textScore + 0.4*imageScore` in `computePriorityScore`. | **Enhancement:** Use trained text model (e.g. BERT) and/or single multimodal model; train on text+image pairs from your dataset. |
| **Trained model on text+image dataset** | ⚠️ **Image-only:** `ml/train.py` uses image folders only. No text+image pair training yet. | Add text+image pipeline and optional multimodal or dual-model training. |
| **Admin: all issues, filters, Assign Job** | ✅ Admin.jsx lists issues; filters (status, category, priority, location); “Assign Job” opens modal with suggested workers. | — |
| **Auto-suggest workers (location + category)** | ✅ `GET /api/issues/:id/suggest-workers` scores workers by `assignedAreas` + `skillType` vs issue location/category. | — |
| **Worker DB (name, areas, skill)** | ✅ User model: `role: worker`, `assignedAreas[]`, `skillType`. Create via `scripts/create-worker.js`. | — |
| **Worker portal: tasks, In Progress, Complete with proof** | ✅ Worker.jsx: Pending / Work done; Mark In Progress; Complete with notes + proof image via `POST /api/issues/:id/complete`. | Optional: Dedicated worker issue detail page `/worker/issue/:id`. |
| **Completion → notify admin + reporter** | ✅ Reporter: email + in-app. Admins: in-app. Audit log updated. | **Fixed:** Reporter now also gets **email** on assignment (was in-app only). |
| **Full audit trail** | ✅ `auditLog` on Issue (created, assigned, status_change, completed). | Optional: Audit log **view** in Admin UI. |
| **Tech stack** | React (Vite), Node/Express, MongoDB, JWT (HttpOnly), TensorFlow/Keras (image). | Optional: Material UI; S3 for images; PostgreSQL if you prefer. |
| **RBAC, notifications, analytics** | ✅ Roles (citizen/admin/worker), in-app + email notifications, admin stats. | — |

---

## 2. Suggested Improvements (No Rebuild)

1. **AI priority (high impact)**  
   - Keep current fusion as fallback.  
   - Add **text severity model**: train a small BERT/transformer or keyword+NLP scorer on your text+image dataset (label = priority).  
   - Option A: **Dual pipeline** – image model (existing) + text model → fuse in Node (e.g. 0.5*image + 0.5*text).  
   - Option B: **Multimodal model** (image + text → priority) in Python; expose single `POST /api/predict-priority` that returns High/Medium/Low + score.  
   - See **Section 7** for a sample integration pipeline.

2. **Use your existing dataset (text + image pairs)**  
   - If dataset has (image, description, priority) rows:  
     - Extend `ml/train.py` or add `ml/train_priority.py` to train:  
       - Image → severity (or reuse current image model).  
       - Text → severity (TF/Keras text model or call to a small BERT).  
     - Combine into one priority score and optionally store “priority model version” on Issue for A/B or rollback.

3. **Reporter email on assignment**  
   - ✅ **Done:** Assign route now sends `sendIssueAssignedEmail` to reporter (respecting `emailNotifications`).

4. **Admin completion email (optional)**  
   - Currently admins get in-app only on completion. Add `sendIssueCompletedEmail` (or a dedicated “admin digest”) to mailer and call it for each admin when status → Completed.

5. **Audit log UI**  
   - In Admin (and optionally Issue Detail), add an “Audit trail” section that renders `issue.auditLog` (action, user, at, details).

6. **Worker task detail page (optional)**  
   - Add route `/worker/issue/:id` that shows full issue (image, title, description, location, priority) and actions (In Progress, Complete), reusing components from Worker list + Complete modal.

7. **Image storage**  
   - For production, replace local `backend/uploads` with S3/Firebase: multer → upload to cloud, store URL in `issue.imagePath` and `completionProof.imagePath`.

8. **API documentation**  
   - Add OpenAPI/Swagger spec (e.g. `docs/openapi.yaml`) and serve Swagger UI under `/api-docs` for clearer API list and testing.

---

## 3. System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React + Vite + Tailwind)                         │
│  Landing │ Report │ Community │ My Complaints │ Profile │ Admin │ Worker │ Chat   │
└─────────────────────────────────────────┬───────────────────────────────────────┘
                                          │ REST + JWT (HttpOnly cookie)
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                      BACKEND (Node.js + Express)                                 │
│  /api/auth │ /api/users │ /api/issues │ /api/community │ /api/workers │ /api/admin│
│  /api/notifications │ /api/chat │ /api/uploads │ /api/predict-upload              │
└──────────────┬────────────────────────────────┬────────────────────────────────┘
               │                                 │
               ▼                                 ▼
┌────────────────────────────┐    ┌────────────────────────────────────────────────┐
│  MongoDB                   │    │  ML (Python)                                    │
│  Users (role, areas, skill) │    │  predict.py  → image → category + severity      │
│  Issues (priorityScore,     │    │  (Optional) train_priority.py → text+image      │
│   assignedTo, auditLog,    │    │  Fusion: 0.6*text + 0.4*image in Node or Python │
│   completionProof)        │    │  predictHelper.js spawns predict.py              │
│  Notifications             │    └────────────────────────────────────────────────┘
└────────────────────────────┘
```

**Mermaid version** (for Confluence/GitHub):

```mermaid
flowchart LR
  subgraph Frontend["Frontend (React)"]
    A[Report] B[Community] C[Admin] D[Worker] E[Profile]
  end
  subgraph Backend["Backend (Express)"]
    API[REST API]
  end
  subgraph Data["Data"]
    MongoDB[(MongoDB)]
    ML[ML Python]
  end
  Frontend -->|JWT cookie| API
  API --> MongoDB
  API -->|spawn| ML
```

---

## 4. Database Schema Design

Full schema is in **`docs/DATABASE.md`**. Summary and suggested additions:

### User
| Field | Type | Description |
|-------|------|-------------|
| name, email, password | String | Required; password hashed. |
| role | String | `citizen` \| `admin` \| `worker`. |
| assignedAreas | [String] | Worker: e.g. ["JP Nagar", "BTM"]. |
| skillType | String | Worker: Roads, Sanitation, Streetlight, Infrastructure, General. |
| emailNotifications | Boolean | Optional; if false, no system emails. |
| deactivated | Boolean | Admin can deactivate; blocks login. |

### Issue
| Field | Type | Description |
|-------|------|-------------|
| title, description, category | String | Required (category enum). |
| location* | String | locationArea, locationLandmark, pincode, district, exactDetails, lat/lng. |
| priority | String | Low \| Medium \| High \| Urgent. |
| priorityOrder | Number | 1–4 for sort. |
| **priorityScore** | Number | **AI 0–1 (fusion of text + image).** |
| status | String | New \| Assigned \| In Progress \| Pending \| Completed \| Resolved. |
| assignedTo, assignedAt | ObjectId, Date | Set on Assign. |
| completionProof | { imagePath, notes, completedAt } | Set on Complete. |
| completedAt | Date | Set when status → Completed. |
| **auditLog** | [{ action, userId, at, details }] | Full audit trail. |
| dueDate, slaExceededNotifiedAt | Date | SLA. |
| reportedBy | ObjectId ref User | Required. |

**Optional future field:** `priorityModelVersion` (string) if you version your AI priority model.

---

## 5. API Endpoints List

Full reference: **`docs/API.md`**. Condensed list:

| Method | Path | Description |
|--------|------|-------------|
| **Auth** | | |
| POST | `/api/auth/signup` | Register (name, email, password). |
| POST | `/api/auth/login` | Login; sets HttpOnly cookie. |
| POST | `/api/auth/logout` | Clear cookie. |
| GET | `/api/auth/me` | Current user. |
| **Issues** | | |
| GET | `/api/issues` | List (role-filtered). Query: status, category, priority, q, page, limit. |
| GET | `/api/issues/:id` | Single issue. |
| GET | `/api/issues/:id/suggest-workers` | **Admin.** Suggested workers (location + category). |
| POST | `/api/issues` | Create issue (multipart; image optional; AI priority set). |
| PATCH | `/api/issues/:id` | Update (owner). |
| PATCH | `/api/issues/:id/priority` | **Admin.** Set priority. |
| PATCH | `/api/issues/:id/status` | Admin: any; Worker: In Progress / Completed. |
| PATCH | `/api/issues/:id/assign` | **Admin.** Body: workerId. Notifies reporter (email+in-app) and worker. |
| POST | `/api/issues/:id/complete` | **Worker.** proofImage + notes; notifies reporter + admins. |
| PATCH | `/api/issues/bulk` | **Admin.** ids, status, priority, workerId. |
| DELETE | `/api/issues/:id` | **Admin.** |
| **Community** | GET `/api/community/issues` | All issues (filters). |
| **Workers** | GET `/api/workers` | **Admin.** List workers. |
| **Admin** | GET `/api/admin/stats` | Analytics. GET `/api/admin/export` CSV. GET `/api/admin/users`. |
| **Notifications** | GET/PATCH `/api/notifications` | List, mark read. |
| **Other** | POST `/api/predict-upload` | No auth; image → suggested category. GET `/api/health`. |

**Suggested for AI priority (Section 7):**  
`POST /api/predict-priority` — body: optional image (multipart), optional text; response: `{ priority, priorityScore }`.

---

## 6. Folder Structure

**Current (relevant):**

```
CivicLensFinalProject/
├── backend/
│   ├── config/           # db.js
│   ├── middleware/       # auth.js (protect, restrictTo), validate.js
│   ├── models/           # User.js, Issue.js, Notification.js, Comment.js
│   ├── routes/           # auth, users, issues, community, workers, admin, stats, notifications, chat
│   ├── utils/            # mailer.js
│   ├── scripts/          # create-admin.js, create-worker.js, list-workers.js
│   ├── uploads/          # issue + proof images (local)
│   ├── server.js
│   └── .env
├── frontend/src/
│   ├── components/       # AppShell, RequireAuth, LocationMapPicker, VoiceInput, …
│   ├── context/          # AuthContext
│   ├── pages/            # Landing, Report, Community, MyComplaints, Profile, Admin, Worker, IssueDetail
│   └── App.jsx
├── ml/
│   ├── predict.py        # Keras image → category
│   ├── predictHelper.js  # Node spawn bridge
│   ├── train.py          # Image-only training
│   ├── saved_model/      # .keras + class_names.json
│   └── requirements.txt
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   └── PROJECT_GOAL_AND_IMPROVEMENTS.md  (this file)
└── scripts/
    └── dev.js            # Start backend then frontend with proxy
```

**Suggested additions (no rebuild):**

```
ml/
├── train_priority.py      # (Optional) Train priority from text+image dataset
├── text_severity.py      # (Optional) BERT/keyword text → severity score
├── predict_priority.py   # (Optional) Single entry: image + text → priority + score
backend/
├── services/             # (Optional) priorityService.js – call ML or fuse in Node
```

---

## 7. Sample AI Priority Classifier Pipeline (Integration)

Goal: **Automatic High/Medium/Low from image + text** using your existing dataset and scalable architecture.

### 7.1 Current flow (keep as fallback)

1. **On issue create:**  
   - Text → `inferPriorityFromText(title, description)` → Urgent/High/Medium/Low.  
   - If image: `predictFromFile(path)` → category + confidence; map category to `IMAGE_SEVERITY`.  
   - `priorityScore = 0.6 * textScore + 0.4 * imageScore`; store `priority`, `priorityOrder`, `priorityScore`.

### 7.2 Option A: Dual model (image + text) in Node

- **Image path:** Keep `ml/predict.py`; add a **severity** output or map existing class to severity (already done via `IMAGE_SEVERITY`).
- **Text path:** Add `ml/text_severity.py` that:
  - Input: title + description (or a single text field).
  - Output: severity score 0–1 (or Low/Medium/High).
  - Implementation: (1) Keyword scoring (current logic in Node moved to Python for consistency), or (2) Small Keras/BERT text model trained on your dataset’s (text, priority) pairs.
- **Node:** On issue create, if image → call `predictFromFile`; if text → call `text_severity.py` (e.g. spawn or HTTP).  
  Fusion: `priorityScore = w1 * imageSeverity + w2 * textSeverity` (e.g. 0.4 + 0.6). Map to priority label and store.

### 7.3 Option B: Single “predict priority” API (Python)

- New script: `ml/predict_priority.py`:
  - Inputs: image path (optional), title (optional), description (optional).
  - If image: run existing image model → category/severity.
  - If text: run text model → severity.
  - Fuse in Python; return `{ "priority": "High"|"Medium"|"Low", "priorityScore": 0.85 }`.
- Backend: new route `POST /api/predict-priority` (multipart image + JSON text) or call this only internally on `POST /api/issues` and store result.

### 7.4 Training on your text+image dataset

If your dataset has **(image, text, priority)**:

1. **Image:** Keep or extend `train.py` (e.g. ResNet/EfficientNet/ViT) to predict **severity** or reuse category → severity mapping.
2. **Text:** Build a dataset (description, priority). Train:
   - Option 1: TF/Keras text model (embedding + LSTM/Dense) with class labels Low/Medium/High.
   - Option 2: Fine-tune a small BERT (e.g. `bert-base-uncased`) with a classification head; export to SavedModel or ONNX and call from Python.
3. **Fusion:** In training, you can learn weights (e.g. small NN that takes image_score + text_score → priority) or keep fixed 0.5/0.5 in code.

### 7.5 Minimal “text severity” Python script (sample)

```python
# ml/text_severity.py (sample – keyword-based, replace with BERT if needed)
import sys, json
def score_text(text):
    text = (text or "").lower()
    if any(w in text for w in ["emergency", "urgent", "critical", "collapse"]): return 1.0
    if any(w in text for w in ["broken", "severe", "dangerous", "leaking"]): return 0.75
    if any(w in text for w in ["minor", "small", "cosmetic"]): return 0.25
    return 0.5
if __name__ == "__main__":
    text = " ".join(sys.argv[1:]) or sys.stdin.read()
    print(json.dumps({"severity": score_text(text)}))
```

Node can spawn: `python ml/text_severity.py -- "title" "description"` and parse JSON. Then fuse with image score in `computePriorityScore`.

---

## 8. Code Quality & Security (Already in Place)

- **Modular:** Routes per domain (auth, issues, community, workers, admin); middleware for auth and validation.
- **Validation:** express-validator on all issue create/update; file type/size for uploads.
- **Auth:** JWT in HttpOnly cookie; `protect` + `restrictTo(role)` on sensitive routes.
- **Rate limiting:** Auth and predict-upload endpoints.
- **Helmet:** Security headers.
- **Audit trail:** All status and assignment changes logged on Issue.

Suggested extras: **input sanitization** for long text (e.g. max length already enforced), **CORS** restrict to your frontend origin in production, **env-based secrets** (no keys in repo).

---

## 9. Summary

- **Existing project** already covers: user report flow, AI priority (keyword + image fusion), admin dashboard with assign and worker suggestion, worker portal with complete flow, notifications (email + in-app), RBAC, and audit log.
- **Improvements made:** Reporter now receives **email** when their issue is assigned (in addition to in-app).
- **Recommended next steps:**  
  1) Enhance AI priority with text model or multimodal model using your text+image dataset (Section 7).  
  2) Optionally add audit log UI, worker issue detail page, admin completion email, and cloud image storage.  
  3) Keep current architecture; add only the new ML scripts and one optional `/api/predict-priority` or internal fusion in Node.

For full API and DB details, see **`docs/API.md`** and **`docs/DATABASE.md`**.
