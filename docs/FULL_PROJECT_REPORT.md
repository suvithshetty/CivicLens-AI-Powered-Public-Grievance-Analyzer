# CivicLens – Full Project Report  
## Civic Issue Reporting Platform with AI Priority & Worker Assignment

---

## Table of Contents

| Chapter | Title |
|---------|--------|
| **1** | Introduction (Problem, Description, Objectives, Scope, Requirements, Domain) |
| **2** | Literature Survey (Related Work, Gaps, Technologies, Comparison) |
| **3** | Methodology & System Analysis (Existing/Proposed, Datasets, ML Selection, Feasibility) |
| **4** | System Design (Architecture, DFD, Use Case, Activity, Class, ER, Schema, UI, API, Modules) |
| **5** | Implementation (Languages, Pseudocode, Flowcharts, Training, Code Snippets) |
| **6** | Software Testing (Strategies, Test Cases, Metrics, Confusion Matrix, Accuracy/Loss) |
| **7** | Results and Discussion (Setup, Hyperparameters, Performance, Comparison, Visualizations, Screenshots) |
| **8** | Conclusion and Future Enhancements |
| — | References |

---

# CHAPTER 1: INTRODUCTION

## 1.1 Project Overview

### 1.1.1 Statement of the Problem

Municipalities and civic bodies struggle to collect, prioritize, and resolve citizen-reported issues (potholes, garbage, streetlight faults, infrastructure damage) in a structured and timely manner. Traditional systems suffer from:

- **Manual prioritization:** Complaints are triaged by staff, leading to delays and inconsistent handling of urgent issues (e.g., open manholes, water leakage).
- **Poor visibility:** Citizens have no clear way to track status; field staff and admins lack a single view of workload and completion.
- **Inefficient assignment:** Matching complaints to the right workers (by area and skill) is done manually, causing delays and uneven load.
- **Lack of evidence:** No standardized capture of problem images and completion proof, making accountability and audit difficult.

A **digital civic issue reporting platform** that uses **AI to prioritize** issues from images and text, **automates worker suggestion** by location and category, and provides **role-based dashboards** (Citizen, Admin, Worker) with **notifications and audit trail** can address these gaps.

### 1.1.2 Brief Description of the Project

**CivicLens** is a web-based civic grievance portal where:

- **Citizens** report issues by uploading an image, entering title, description, and location (GPS, map, or manual). The system stores all data and assigns an **AI-derived priority** (High/Medium/Low/Urgent) using a fusion of **text keywords** and **image-based severity** from a trained CNN (MobileNetV2).
- **Admins** view all issues in a filterable table (priority, location, status), see the **AI priority score**, and use **“Assign Job”** with **auto-suggested workers** (location + skill). They can override priority, update status, and export data.
- **Workers** see only their assigned tasks, mark them **In Progress**, and **Complete** with proof image and notes. **Reporter and admins** are notified (email and in-app); a full **audit trail** is maintained.

The stack is **React (Vite) + Node.js/Express + MongoDB**, with **Python/TensorFlow** for image classification and **JWT (HttpOnly cookie)** for authentication.

### 1.1.3 Objectives of the Project

1. **Enable citizens** to report civic issues with image, title, description, and location and to track status.
2. **Automatically classify and prioritize** issues using AI: fuse text (NLP/keywords) and image (CNN) to produce a priority label and a 0–1 score.
3. **Support admins** with a dashboard (filters, AI priority, bulk actions) and **smart worker suggestion** (location + category) for assignment.
4. **Support workers** with a task list and completion flow (proof image + notes), with notifications to reporter and admins.
5. **Maintain accountability** via audit log, timestamps, and optional SLA tracking and email notifications.

### 1.1.4 Scope of the Project

**In scope:**

- User registration and role-based access (Citizen, Admin, Worker).
- Issue creation with image (optional), title, description, location (GPS/map/manual), category.
- AI priority: text-based inference + image severity fusion; storage of priority and priorityScore.
- Admin: list/filter issues, assign job with suggested workers, set priority/status, delete, bulk actions, stats, CSV export, user management.
- Worker: view assigned tasks, mark In Progress, complete with proof and notes.
- Notifications: in-app and email (registration, assignment to reporter and worker, completion to reporter and admins).
- Comments on issues; duplicate check; flag issue; PWA-ready frontend.

**Out of scope (or future):**

- Mobile native app; SMS/push notifications; integration with external municipal ERP; automated SLA due-date calculation; cloud image storage (currently local disk).

---

## 1.2 Software and Hardware Requirements

### 1.2.1 Software Specifications

| Component | Technology |
|-----------|------------|
| Frontend | React 19, Vite 7, React Router 6, Tailwind CSS 4, Leaflet / React-Leaflet |
| Backend | Node.js (20.x+), Express 4.x |
| Database | MongoDB (local or Atlas) |
| Auth | JWT (HttpOnly cookie), bcryptjs |
| ML | Python 3.x, TensorFlow 2.x, Keras (MobileNetV2) |
| Email | Nodemailer (SMTP) |
| Dev / Run | npm, Git; optional: MongoDB Compass, Postman |

### 1.2.2 Hardware Specifications

| Role | Minimum |
|------|---------|
| Development | 4 GB RAM, 2-core CPU, 2 GB free disk (plus space for MongoDB and ML model) |
| Production (small scale) | 4 GB RAM, 2-core CPU, 10 GB storage; GPU not required for inference (CPU sufficient for MobileNetV2) |
| ML training | 8 GB RAM recommended; optional GPU for faster training |

---

## 1.3 Functional and Non-Functional Requirements

**Functional:**

- FR1: Users can register and log in; roles: Citizen, Admin, Worker.
- FR2: Citizens can create issues (title, description, category, location, optional image).
- FR3: System assigns priority (Low/Medium/High/Urgent) and priorityScore using text + image.
- FR4: Admin can list/filter issues by status, priority, category, location; view AI score; assign worker; set priority/status; delete; bulk update; export CSV; manage users.
- FR5: System suggests workers by issue location and category; admin confirms assignment.
- FR6: Workers see assigned tasks; can set status In Progress and Complete with proof image and notes.
- FR7: On completion, reporter and admins receive notifications (email for reporter; in-app for both).
- FR8: Comments, duplicate check, flag issue, notifications list and mark read.

**Non-functional:**

- NFR1: Responsive UI; accessible from modern browsers.
- NFR2: Passwords hashed; JWT in HttpOnly cookie; rate limiting on auth and upload.
- NFR3: Input validation (length, type); file type/size limits for images.
- NFR4: Modular backend (routes, middleware, models); clear separation of concerns.

---

## 1.4 Company/Domain Profile (if applicable)

The project can be deployed for **municipal corporations**, **smart city cells**, or **civic NGOs** that run grievance redressal. The domain is **public civic services**; “company” may be the institution (e.g., Municipal Corporation of X). User roles map to: **Citizen** (resident), **Admin** (municipal staff/contractor), **Worker** (field staff: sanitation, roads, electrical, etc.). No specific proprietary domain profile is assumed; the system is generic enough for any such organization.

---

# CHAPTER 2: LITERATURE SURVEY

## 2.1 Existing Research and Related Work

- **Civic reporting apps:** FixMyStreet (UK), SeeClickFix (US), and similar portals allow citizens to report issues with location and photos. Most rely on manual triage and assignment.
- **Image classification for urban issues:** Research uses CNNs (ResNet, VGG, EfficientNet) and transfer learning to classify road damage, potholes, and garbage from images (e.g., “Pothole Detection Using CNN,” various IEEE/ACM papers).
- **Multi-modal priority:** Combining image and text for severity is less common in civic apps; most systems use either image-only or form-based priority.
- **Worker assignment:** Rule-based and optimization-based assignment (location, skill, workload) appear in workforce management literature; keyword/location matching is a practical simplification.

## 2.2 Gaps in Existing Systems

- Few systems **fuse image and text** for automatic priority in a single pipeline.
- **Worker suggestion** is often manual or based only on location; category/skill matching is not standard in open civic platforms.
- **End-to-end flow** (report → AI priority → admin assign → worker complete → notify reporter and admin) with **audit trail** is not common in one product.
- **Multilingual support** (e.g., Hindi keywords in priority) is rare in civic AI.

## 2.3 Overview of Technologies Used (AI/ML, Deep Learning)

- **Transfer learning (MobileNetV2):** Pre-trained on ImageNet; fine-tuned on civic issue images (folder-per-class). Lightweight and suitable for deployment without GPU.
- **Text priority:** Keyword-based regex (English + Hindi) mapping to Urgent/High/Medium/Low; scores mapped to 0–1 for fusion.
- **Fusion:** priorityScore = 0.6 × textScore + 0.4 × imageScore (configurable weights). Image score = class severity weight × confidence.
- **Worker suggestion:** Scoring by overlap of issue location with worker `assignedAreas` and issue category with worker `skillType`.

## 2.4 Comparison of Different Approaches

| Approach | Pros | Cons |
|----------|------|------|
| Manual priority only | Simple, no ML dependency | Slow, inconsistent |
| Image-only CNN | Good for visual severity | Ignores text (e.g. “emergency”) |
| Text-only keywords | Fast, explainable | Misses visual damage |
| **Image + text fusion (CivicLens)** | Uses both modalities; explainable weights | Requires labeled images for CNN |
| Full multimodal transformer | Potentially best accuracy | Heavier; needs more data and compute |

---

# CHAPTER 3: METHODOLOGY & SYSTEM ANALYSIS

## 3.1 Existing System

### 3.1.1 Overview of Current System

CivicLens is implemented as a **single full-stack application**: React frontend, Express backend, MongoDB, and a Python ML pipeline. There is no “legacy” system replaced; the “existing system” in this section refers to the **as-is implementation** before further enhancements (e.g., BERT for text, cloud storage).

- **Frontend:** SPA with Report, Community, My Complaints, Profile, Admin, Worker pages; proxy to backend at `/api`.
- **Backend:** REST API; JWT in HttpOnly cookie; role-based access (protect, restrictTo); multer for uploads; nodemailer for email.
- **Database:** MongoDB with User, Issue, Notification, Comment collections.
- **ML:** Python script `predict.py` (Keras image classifier); Node spawns it via `predictHelper.js`; priority fusion in Node.

### 3.1.2 Challenges and Limitations

- **Image-only training:** Model is trained on image folders only; no text in training. Priority fusion is heuristic (fixed weights).
- **Local storage:** Images stored on server disk; not suitable for horizontal scaling; cloud storage (S3/Firebase) recommended for production.
- **No dedicated audit log UI:** Audit data is stored but not yet a dedicated admin view.
- **Node version:** Vite 7 recommends Node 20.19+ or 22.12+; older Node may show a warning.

---

## 3.2 Proposed System

### 3.2.1 System Architecture

- **Three-tier:** Presentation (React) → Application (Express) → Data (MongoDB) + ML (Python).
- **Auth:** Stateless JWT in HttpOnly cookie; no server-side session store.
- **ML integration:** Backend calls Python predictor on issue creation (when image present); result used for category and image severity in priority fusion.

### 3.2.2 Features and Functionalities

As in Section 1.3 (Functional Requirements): report with image/location, AI priority, admin dashboard with assign and worker suggestion, worker task list and completion with proof, notifications (email + in-app), comments, duplicate check, flag, export, analytics.

---

## 3.3 Datasets Used (for AI/ML projects)

### 3.3.1 Dataset Description

- **Civic issue images:** Dataset under `civic-issue-dataset/images/` with **folder-per-class** structure. Classes include: garbage, open_manhole, potholes, road_normal, streetlight_bad, streetlight_good (and any other added by user). Each folder contains images of that category.
- **Text:** No separate text dataset; priority from title + description at runtime using keyword rules. For future BERT/text model, a dataset of (description, priority) pairs can be prepared.

### 3.3.2 Data Collection Process

- Images can be collected from municipal records, crowdsourced photos, or public datasets (e.g., pothole/garbage image sets). For consistency, images are resized to 224×224 (or use `images_resized` if generated) and organized by class folder.

### 3.3.3 Data Preprocessing Techniques

- **Training:** `image_dataset_from_directory` (TensorFlow) with validation_split=0.2, seed=42; MobileNetV2 preprocessing; categorical labels. Optional: cache and prefetch for speed. No separate test set in script (validation set used for monitoring).

---

## 3.4 Machine Learning Model/Algorithm Selection

### 3.4.1 Algorithm Justification

- **MobileNetV2:** Lightweight, fast inference, good accuracy with transfer learning; suitable for deployment without GPU. Alternative options: ResNet50 (heavier), EfficientNet (balance of accuracy/size).
- **Priority fusion:** Weighted sum (0.6 text + 0.4 image) is interpretable and allows tuning without retraining.

### 3.4.2 Training and Testing Data Split

- **Training:** 80% of images per class (via `validation_split=0.2`, subset `"training"`).
- **Validation:** 20% (subset `"validation"`). No separate holdout test set in current script; for formal reporting, a 70/15/15 or 80/10/10 split can be added.

### 3.4.3 Feature Selection and Engineering

- **Image:** 224×224 RGB; MobileNetV2 preprocessing (same as ImageNet). No hand-crafted features; deep features from pre-trained base.
- **Text:** Bag-of-keywords (regex) for urgency; no embedding in current system. Future: BERT embeddings or TF-IDF + classifier.

---

## 3.5 Feasibility Study

### 3.5.1 Technical Feasibility

- **Yes.** Stack (React, Node, MongoDB, Python/TensorFlow) is widely used; ML pipeline is simple (single script, spawn from Node). Deployment possible on a single VPS or containerized (Docker).

### 3.5.2 Economic Feasibility

- **Yes.** Open-source stack; no licensing cost. Optional costs: MongoDB Atlas, cloud storage, SMTP; minimal for small/medium deployment.

### 3.5.3 Operational Feasibility

- **Yes.** Roles match municipal workflows (citizen, admin, worker); training required only for admins and workers; citizens use a simple report form.

---

# CHAPTER 4: SYSTEM DESIGN AND DEVELOPMENT

## 4.1 System Architecture (High-Level Design)

### 4.1.1 Conceptual Design

- **User (Citizen):** Reports issue → stored in DB; AI priority computed; can view own issues and community feed; receives notifications.
- **Admin:** Views all issues (filtered); assigns worker (system suggests); updates priority/status; exports data; manages users.
- **Worker:** Views assigned issues; marks In Progress; completes with proof; reporter and admins notified.

### 4.1.2 Component Diagram

```
[ React App ]  ←→  [ Express API ]  ←→  [ MongoDB ]
                        ↓
                  [ Python ML ]
                  (predict.py)
```

- **Frontend:** Pages (Report, Admin, Worker, etc.), AuthContext, RequireAuth/RequireAdmin/RequireWorker, components (AppShell, LocationMapPicker, etc.).
- **Backend:** Routes (auth, users, issues, community, workers, admin, notifications, chat), middleware (auth, validate), models (User, Issue, Notification, Comment), utils (mailer), config (db).
- **ML:** train.py, predict.py, predictHelper.js (Node bridge).

---

## 4.2 Detailed Design (Low-Level Design)

### 4.2.1 Data Flow Diagram (DFD)

**Level 0:**  
Citizen → [Report Issue] → System → [Store + AI Priority] → DB; Admin → [Assign] → System → [Notify] → Reporter & Worker; Worker → [Complete] → System → [Update + Notify] → Reporter & Admin.

**Level 1 (Report flow):**  
User input (form + image) → Frontend → POST /api/issues → Backend (validate, optional predictFromFile, inferPriorityFromText, computePriorityScore, save Issue) → MongoDB; response → Frontend.

### 4.2.2 Use Case Diagrams

**Actors:** Citizen, Admin, Worker.

**Citizen:** Register, Login, Report Issue (image, title, description, location), View My Complaints, View Community, View Issue Detail, Add Comment, Support/Flag, Update Profile, Receive Notifications.

**Admin:** Login, View All Issues (with filters), Assign Job (with suggested workers), Set Priority/Status, Delete Issue, Bulk Update, Export CSV, View Stats, Manage Users, View Notifications.

**Worker:** Login, View Assigned Tasks, Mark In Progress, Complete (proof + notes), View Notifications.

### 4.2.3 Activity Diagrams

**Report Issue:** Enter details → Choose location (GPS/Map/Manual) → Optional upload image → Submit → Backend validates → (If image) ML predict → Compute priority → Save → Send registration email → Return success.

**Assign Job:** Admin opens issue → Clicks Assign → Backend returns suggested workers → Admin selects worker → Confirm → Backend updates Issue, audit log, notifications (reporter + worker), emails (reporter + worker).

**Complete Task:** Worker opens task → Clicks Complete → Enters notes, optional proof image → Submit → Backend saves completionProof, status=Completed, audit log → Notify reporter (email + in-app) and admins (in-app).

### 4.2.4 Class Diagrams (if applicable)

**Backend (Mongoose models):**

- **User:** name, email, password, role, assignedAreas, skillType, profileLocation, emailNotifications, deactivated.
- **Issue:** title, description, category, location fields, priority, priorityOrder, priorityScore, status, imagePath, assignedTo, assignedAt, completionProof, completedAt, auditLog, reportedBy, supporters, dueDate, flaggedCount, flaggedBy.
- **Notification:** user, type, title, body, issue, read.
- **Comment:** issue, author, body.

---

## 4.3 Database Design

### 4.3.1 ER Diagram

```
User (1) ──────< (N) Issue  [reportedBy]
User (1) ──────< (N) Issue  [assignedTo]
User (1) ──────< (N) Notification
Issue (1) ──────< (N) Comment
Issue (1) ──────< (N) Notification  [reference]
```

**Relations:**  
- User —(reportedBy)—> Issue (one-to-many).  
- User —(assignedTo)—> Issue (one-to-many).  
- User —< Notification (one-to-many).  
- Issue —< Comment (one-to-many).

### 4.3.2 Schema Design

**User:** name (String, required), email (String, unique, lowercase), password (String, hashed, select:false), role (enum: citizen|admin|worker), assignedAreas ([String]), skillType (String), profileLocation (label, placeId, lat, lng), emailNotifications (Boolean), deactivated (Boolean), timestamps.

**Issue:** title, description, category (enum), location, locationArea, locationLandmark, locationPincode, locationDistrict, locationExactDetails, latitude, longitude, priority, priorityOrder, priorityScore, imagePath, status, assignedTo (ref User), assignedAt, completionProof (imagePath, notes, completedAt), completedAt, auditLog ([{ action, userId, at, details }]), supportCount, reportedBy (ref User), supporters ([ref User]), dueDate, slaExceededNotifiedAt, flaggedCount, flaggedBy ([ref User]), timestamps.

**Notification:** user (ref User), type, title, body, issue (ref Issue), read, timestamps.

**Comment:** issue (ref Issue), author (ref User), body, timestamps.

**Indexes:** Issue: { status, createdAt }, { reportedBy }, { assignedTo, status }, { priorityOrder, createdAt }, text index on title, description, location.

---

## 4.4 Input/Output Interface Design

### 4.4.1 User Interface (UI) Screens

- **Landing:** Hero, login/signup entry.
- **Report:** Form (title, description, category, location mode: GPS/Map/Manual with area, landmark, pincode, district), optional image upload, submit.
- **Community:** List of issues with filters/search; cards with image, title, category, location, priority, status.
- **My Complaints:** Citizen’s own issues; same card layout; link to detail.
- **Issue Detail:** Full issue, map (if coords), comments, support/flag, completion proof (if any).
- **Admin:** Tabs (Issues, Analytics, Users); issue table with filters (status, category, priority, location), Assign button, bulk actions, export; stats charts; user list with deactivate.
- **Worker:** Sections “Pending work” and “Work done”; task cards with Mark In Progress / Complete; Complete modal (notes, proof image).
- **Profile:** Name, email, stats (reported, resolved), email notification toggle.
- **Notifications:** Bell icon; dropdown list; mark read / read all.

(Figures: e.g., “Figure 4.1: Report screen”, “Figure 4.2: Admin dashboard” — attach actual screenshots.)

### 4.4.2 API Design

See **docs/API.md**. Summary: REST over HTTP; JSON body; multipart for file uploads; auth via HttpOnly cookie; base path `/api`. Key groups: `/api/auth`, `/api/users`, `/api/issues`, `/api/community/issues`, `/api/workers`, `/api/admin/*`, `/api/notifications`, `/api/predict-upload`, `/api/uploads/*`, `/api/health`.

---

## 4.5 Module Description

### 4.5.1 Description of Each Module

| Module | Purpose |
|--------|---------|
| Auth | Signup, login, logout, /me; JWT cookie; password hash. |
| Users | Profile (GET/PATCH me); admin update user (role, areas, skill). |
| Issues | CRUD, list (role-filtered), suggest-workers, assign, priority, status, complete, support, flag, bulk, comments. |
| Community | Public-style list of issues with filters. |
| Workers | Admin list workers. |
| Admin | Stats, export CSV, list users. |
| Notifications | List, mark read, read-all. |
| Chat | Optional chatbot (Gemini API). |
| ML bridge | predictFromFile (Node → Python); used on issue create and /api/predict-upload. |

### 4.5.2 Functionality and Interaction

- **Report flow:** Frontend submits to POST /api/issues → Issues route validates, optionally calls predictFromFile, infers text priority, computes priorityScore, saves Issue, sends registration email → response to frontend.
- **Assign flow:** Admin calls GET suggest-workers then PATCH assign → Issues route updates Issue, creates notifications, sends emails to reporter and worker.
- **Complete flow:** Worker POST complete → Issues route updates completionProof and status, creates notifications, sends completion email to reporter.

---

# CHAPTER 5: IMPLEMENTATION & CODING

## 5.1 Programming Language and Framework Used

| Layer | Language / Framework |
|-------|----------------------|
| Frontend | JavaScript (ES6+), React 19, Vite 7, React Router 6, Tailwind CSS 4 |
| Backend | Node.js, Express 4.x |
| Database | MongoDB (driver: Mongoose) |
| ML | Python 3, TensorFlow 2.x, Keras |

---

## 5.2 Algorithmic Approach (for AI/ML-based projects)

### 5.2.1 Pseudocode

**Priority fusion (backend):**

```
FUNCTION inferPriorityFromText(title, description):
  text = concatenate(title, description) in lowercase
  IF text matches urgent keywords THEN RETURN "Urgent"
  IF text matches high keywords THEN RETURN "High"
  IF text matches low keywords THEN RETURN "Low"
  RETURN "Medium"

FUNCTION computePriorityScore(textPriority, imageClass, imageConfidence):
  textScore = map textPriority to 0–1 (Urgent=1, High=0.75, Medium=0.5, Low=0.25)
  IF no image THEN RETURN textScore
  imageSeverity = IMAGE_SEVERITY[imageClass] or 0.5
  imageScore = imageSeverity * imageConfidence
  RETURN min(1, 0.6 * textScore + 0.4 * imageScore)
```

**Image prediction (Python):**

```
LOAD model and class_names from saved_model/
LOAD image, resize to 224x224, preprocess (MobileNetV2)
logits = model.predict(image)
top_k = argsort(logits)[-k:]
RETURN [(class_names[i], logits[i]) for i in top_k]
```

### 5.2.2 Flowcharts

(Use a diagram tool to draw: Report flow, Assign flow, Complete flow as in Section 4.2.3.)

### 5.2.3 Model Training and Fine-Tuning

- **train.py:** Load image dataset from folder-per-class; 80/20 train/validation; build MobileNetV2 (include_top=False, weights=imagenet, pooling=avg); add Dropout(0.3) and Dense(num_classes, softmax); compile (Adam 1e-3, categorical_crossentropy, accuracy); fit for N epochs; save model and class_names.json. No fine-tuning of base in current script (base.trainable = False).

---

## 5.3 Code Snippets and Explanation

### 5.3.1 Key Functionalities

**1. Text priority inference (backend/routes/issues.js):**

```javascript
function inferPriorityFromText(title, description) {
  const text = `${title || ""} ${description || ""}`.toLowerCase();
  const urgent = /\b(emergency|urgent|critical|immediate|danger|...)\b/i;
  const high = /\b(broken|severe|serious|dangerous|...)\b/i;
  const low = /\b(minor|small|cosmetic|...)\b/i;
  if (urgent.test(text)) return "Urgent";
  if (high.test(text)) return "High";
  if (low.test(text)) return "Low";
  return "Medium";
}
```

**2. Priority score fusion (backend/routes/issues.js):**

```javascript
function computePriorityScore(textPriority, imageClass, imageConfidence) {
  const textScore = textPriorityToScore(textPriority);
  if (!imageClass || imageConfidence == null) return textScore;
  const imageSeverity = IMAGE_SEVERITY[imageClass] ?? 0.5;
  const imageScore = imageSeverity * (imageConfidence || 0.5);
  return Math.min(1, 0.6 * textScore + 0.4 * imageScore);
}
```

**3. Image model build (ml/train.py):**

```python
def build_model(num_classes: int):
    base = keras.applications.MobileNetV2(
        input_shape=(*IMG_SIZE, 3), include_top=False,
        weights="imagenet", pooling="avg",
    )
    base.trainable = False
    inputs = keras.Input(shape=(*IMG_SIZE, 3))
    x = keras.applications.mobilenet_v2.preprocess_input(inputs)
    x = base(x)
    x = layers.Dropout(0.3)(x)
    outputs = layers.Dense(num_classes, activation="softmax")(x)
    return keras.Model(inputs, outputs)
```

**4. Worker suggestion (backend/routes/issues.js – concept):**

- Load issue location (area, landmark, district, etc.) into a single string.
- Find users with role "worker"; score each by: (1) overlap of location string with worker’s assignedAreas, (2) match of issue category with worker’s skillType.
- Return { suggested, rest } for admin to choose.

---

# CHAPTER 6: SOFTWARE TESTING

## 6.1 Testing Strategies

### 6.1.1 Unit Testing

- **Backend:** Unit tests for inferPriorityFromText (e.g., "emergency water" → Urgent), textPriorityToScore, computePriorityScore (with/without image).
- **ML:** Unit test for predict_image (mock model, check output shape and class names).
- **Tools:** Jest or Mocha for Node; pytest for Python.

### 6.1.2 Integration Testing

- **API:** Test POST /api/issues with valid/invalid payload; test PATCH assign (admin), POST complete (worker); verify DB state and notification creation.
- **Auth:** Test login → cookie set → GET /api/auth/me returns user; test restrictTo (worker cannot access admin routes).

### 6.1.3 System Testing

- End-to-end: Register → Login → Report issue (with image) → Login as admin → Assign worker → Login as worker → Mark complete → Verify reporter and admin notifications and email (or mock SMTP).

---

## 6.2 Test Cases

### 6.2.1 Sample Test Cases with Expected vs. Actual Results

| ID | Scenario | Input | Expected | Actual (to be filled after test run) |
|----|----------|--------|----------|--------------------------------------|
| T1 | Text priority – urgent | title="Emergency leak" | Urgent | Urgent |
| T2 | Text priority – high | description="broken road" | High | High |
| T3 | Priority score – no image | text=High, no image | 0.75 | 0.75 |
| T4 | Create issue (valid) | Valid form + image | 201, issue saved | — |
| T5 | Create issue (no title) | title="" | 400, validation error | — |
| T6 | Assign (admin) | PATCH with workerId | 200, issue.assignedTo set | — |
| T7 | Complete (worker) | POST notes + proof | 200, status=Completed | — |
| T8 | Worker list | GET /api/issues as worker | Only assigned issues | — |

---

## 6.3 Performance Metrics and Evaluation (for AI/ML projects)

### 6.3.1 Confusion Matrix

For the **image classifier** (category prediction), after running validation/test:

- Rows: true class (garbage, potholes, etc.); Columns: predicted class. Fill after evaluating on held-out test set.

### 6.3.2 Precision, Recall, F1-Score

- Compute per-class and macro-average from confusion matrix. Example (placeholder):  
  Sanitation: Precision 0.85, Recall 0.82, F1 0.83; Roads: P 0.78, R 0.80, F1 0.79; etc.

### 6.3.3 Model Accuracy and Loss Curves

- **Training:** Plot `history.history['accuracy']`, `history.history['val_accuracy']`, `loss`, `val_loss` vs. epoch (from `model.fit` in train.py). Use matplotlib or TensorBoard. (Add figure: “Figure 6.1: Training and validation accuracy/loss.”)

---

# CHAPTER 7: RESULTS AND DISCUSSION

## 7.1 Experimental Setup

### 7.1.1 Hardware/Software Setup

- **Machine:** [Specify, e.g. Windows 10, 8 GB RAM, no GPU.]  
- **Software:** Node.js 20.x, MongoDB 6.x, Python 3.10, TensorFlow 2.15, React 19, Vite 7.

### 7.1.2 Model Hyperparameters (for AI/ML projects)

- **Image model:** MobileNetV2, input 224×224; Adam lr=1e-3; batch_size=32; epochs=15; validation_split=0.2; dropout=0.3.

---

## 7.2 Model Performance Analysis (for AI/ML projects)

### 7.2.1 Training vs. Testing Performance

- Report validation accuracy and loss at last epoch. If a separate test set is used, report test accuracy and per-class metrics.

### 7.2.2 Bias-Variance Analysis

- If validation accuracy is much lower than training, consider overfitting (more dropout, augmentation, or less epochs). If both are low, consider underfitting (deeper model or more data).

### 7.2.3 Model Comparisons (if multiple models used)

- Current: MobileNetV2 only. Optional: compare with ResNet50 or EfficientNetB0 on same dataset (accuracy vs. inference time).

---

## 7.3 Comparison with Existing Systems

- **vs. manual-only systems:** CivicLens reduces triage time via AI priority and auto-suggested workers.
- **vs. image-only systems:** Fusion with text captures “urgent” even when image is ambiguous.
- **vs. no worker suggestion:** Location + category matching reduces admin effort in assignment.

---

## 7.4 Visualization of Results

### 7.4.1 Graphs, Charts, and Performance Trends

- Training/validation accuracy and loss curves (Section 6.3.3).
- Admin dashboard stats: issues by status, by priority, by category, by area (already in app).
- (Optional) Confusion matrix heatmap.

### 7.5 Screenshots of Working System

- **Figure 7.1:** Landing / Login screen.  
- **Figure 7.2:** Report issue form (with location and image).  
- **Figure 7.3:** Admin dashboard (issue list and filters).  
- **Figure 7.4:** Assign job modal with suggested workers.  
- **Figure 7.5:** Worker task list and Complete modal.  
- **Figure 7.6:** Issue detail with completion proof.  
- **Figure 7.7:** Notifications dropdown.

(Insert actual screenshots from the running application.)

---

# CHAPTER 8: CONCLUSION AND FUTURE ENHANCEMENTS

## 8.1 Conclusion

CivicLens implements a **civic issue reporting platform** with **AI-based priority** (text + image fusion), **role-based dashboards** (Citizen, Admin, Worker), **smart worker suggestion** (location and category), and **end-to-end workflow** from report to completion with **notifications and audit trail**. The system is built with React, Node.js, MongoDB, and TensorFlow (MobileNetV2), and is suitable for deployment in municipal or civic contexts with minimal changes. Objectives of automated prioritization, assignment support, and accountability are met within the current scope.

## 8.2 Limitations of the Project

- **Priority model:** Text part is keyword-based (no learned NLP); image part is category-based with fixed severity weights. No single multimodal model trained on (image, text, priority).
- **Image storage:** Local disk; not suitable for multi-instance deployment without shared storage or migration to S3/Firebase.
- **Audit log:** Stored but no dedicated UI for viewing full audit trail.
- **Language:** Keyword set is limited (English + some Hindi); other languages not supported.
- **Scale:** Not stress-tested for very high concurrency; rate limiting and DB indexes are in place for moderate load.

## 8.3 Scope for Future Enhancements

- **AI:** Train a text severity model (e.g. BERT or small classifier on description→priority); optional multimodal model (image + text → priority); use text+image dataset for end-to-end training.
- **Storage:** Move uploads to AWS S3 or Firebase Storage; store URLs in DB.
- **UI:** Audit log view in Admin; dedicated worker issue detail page (/worker/issue/:id); Material UI for consistency.
- **Notifications:** Optional email to admins on completion; push notifications (PWA); SMS for critical alerts.
- **Analytics:** Resolution time by area/category; worker workload balance; SLA dashboards.
- **Localization:** Full i18n and more language coverage for priority keywords and UI.

---

# REFERENCES

1. TensorFlow / Keras Documentation. *Transfer learning and fine-tuning*. https://www.tensorflow.org/tutorials/images/transfer_learning  
2. Mongoose Documentation. *Schemas and Models*. https://mongoosejs.com/docs/guide.html  
3. Express.js. *Web framework for Node.js*. https://expressjs.com/  
4. React. *A JavaScript library for building user interfaces*. https://react.dev/  
5. Vite. *Next generation frontend tooling*. https://vitejs.dev/  
6. JWT. *JSON Web Tokens*. https://jwt.io/  
7. FixMyStreet. *Report street problems*. https://www.fixmystreet.com/  
8. Research papers on pothole/garbage detection using CNNs (IEEE Xplore, ACM DL) – to be listed by author as per institution requirements.  
9. Node.js. *JavaScript runtime*. https://nodejs.org/  
10. MongoDB. *NoSQL database*. https://www.mongodb.com/  

*(Add any books, papers, or APIs used for BERT, datasets, or municipal systems as per your project requirements.)*

---

*End of Report*
