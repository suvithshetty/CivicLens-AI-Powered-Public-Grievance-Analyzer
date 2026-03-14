# CivicLens Frontend

React (Vite) app for reporting civic issues with **AI-suggested category** from uploaded images.

## Prerequisites

- **Backend** must be running at `http://localhost:3001` (see `../backend/README.md`).
- Backend uses the ML model in `../ml/saved_model/` — train with `python train.py` in the `ml` folder if needed.

## Run

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Use the upload area to select an image and click **Get suggestion** to see the predicted category (e.g. Roads, Sanitation) and confidence.

## Build

```bash
npm run build
```

Static output is in `dist/`. For production, point your server at `dist` and ensure the API is available (e.g. same origin or configure CORS).

## Stack

- **Vite** + **React 19**
- **Tailwind CSS**
- API calls proxied to `http://localhost:3001` in development (see `vite.config.js`).
