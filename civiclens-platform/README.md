# CivicLens – AI-Powered Public Grievance Redressal & Smart Governance Platform

Institutional municipal complaint and service portal. Flask + MySQL backend, React (plain CSS) frontend, text-only ML classification.

## Next steps to run

1. **MySQL**  
   Create database: `CREATE DATABASE civiclens;`  
   Ensure the user in `.env` has access (e.g. `GRANT ALL ON civiclens.* TO 'root'@'localhost';`).

2. **Backend**  
   - `cd civiclens-platform/backend`  
   - `pip install -r requirements.txt`  
   - Copy `.env.example` to `.env` and set at least:
     - `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DB` (default `civiclens`)  
   - `python app.py` (starts on port 5000; creates tables on first run).  
   - In another terminal: `python scripts/create_admin.py` to create admin (default `admin@civiclens.local` / `admin123`).

3. **Frontend**  
   - `cd civiclens-platform/frontend`  
   - `npm install`  
   - Create `.env` with `VITE_API_URL=http://localhost:5000` (or copy from `.env.example`).  
   - `npm run dev` (e.g. http://localhost:5173).

4. **Run both from root** (optional):  
   From `civiclens-platform`: `npm install` then `npm run dev` to start backend and frontend together (requires `concurrently`).

## Backend (Flask)

- Python 3, Flask, Flask-CORS, Flask-SQLAlchemy, PyMySQL, scikit-learn.
- ML: Text-only TF-IDF + Logistic Regression. Images are evidence only. Evaluation: `cd backend && python -m ml.evaluate`.

## Frontend (React)

- React (Vite), plain CSS only, Axios/Fetch, Chart.js, Leaflet (OpenStreetMap).
- Set `VITE_API_URL` in `frontend/.env` if the API is not on `http://localhost:5000`.

## Features

- Role-based nav: Guest | Citizen (Dashboard, Profile) | Admin (Dashboard, Complaint Management, Analytics).
- Register complaint: title, description, voice input (Web Speech API), language, Leaflet map picker, image upload (PNG/JPG), SLA selection; AI analysis panel (text-only).
- Track complaint by ID; Community feed (cards); Citizen dashboard with Chart.js; Admin management and analytics.
- Email notifications (SMTP): on registration, resolution, SLA exceeded.
- Rule-based Help Assistant chatbot.
