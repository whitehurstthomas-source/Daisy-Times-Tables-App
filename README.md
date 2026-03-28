# Daisy Times Tables App

A simple, beginner-friendly full-stack multiplication practice app for children.

## Stack

- **Frontend:** React (Vite)
- **Backend:** Node.js + Express
- **Database:** SQLite (Node built-in `node:sqlite`, no native addon install needed)

## Project structure

```text
Daisy-Times-Tables-App/
├── backend/
│   ├── data/                  # SQLite DB created automatically
│   ├── src/
│   │   ├── db.js              # DB connection + schema init
│   │   ├── server.js          # Express API routes
│   │   └── setupDb.js         # Setup script
│   ├── package.json
│   └── schema.sql             # SQL schema reference
├── frontend/
│   ├── src/
│   │   ├── api.js             # Frontend API helper
│   │   ├── App.jsx            # Main UI and quiz flow
│   │   ├── main.jsx
│   │   └── styles.css         # Child-friendly styles
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── package.json               # Root scripts for convenience
└── README.md
```

## Features implemented

- Choose session size: **5, 10, 15, 20, or 25** questions.
- One multiplication question at a time (factors 1–12).
- Large on-screen numpad and Enter button.
- Keyboard number entry and Enter key support.
- Per-question response timing saved in SQLite.
- Every answer saved with session ID, timestamp, correctness, and response time.
- Session start/end/duration tracking.
- Stats page with:
  - fact-level average response time
  - attempts/correct/incorrect per fact
  - overall average response time
  - total questions answered
  - total practice time, total sessions, average session duration
  - practice time per day
- Stats grouping treats **9×8 and 8×9 as the same fact**.
- Reset button with confirmation to wipe all history and stats.
- End-of-session summary with accuracy and average response time.

## Setup instructions

### 1) Install dependencies

Prerequisite: **Node.js 22.5+ (Node 24 is fine)**.

From repo root:

```bash
npm install
npm run install:all
```

### 2) Initialize database (optional but recommended)

```bash
npm run setup-db
```

> The backend also auto-initializes schema at startup.

### 3) Run app locally

```bash
npm run dev
```

- Frontend (dev): `http://localhost:5173`
- Backend API: `http://localhost:4000/api`

## Windows quick start (PowerShell)

1) Install prerequisites:
- [Node.js LTS](https://nodejs.org/) version **22.5+** (includes npm)
- Git (optional, for cloning)

2) Open **PowerShell** in the project root and install packages:

```powershell
npm install
npm run install:all
```

3) (Optional) initialize database:

```powershell
npm run setup-db
```

4) Start frontend + backend together:

```powershell
npm run dev
```

5) Open in browser:
- Frontend (dev): `http://localhost:5173`
- Backend API: `http://localhost:4000/api`

### If `npm run dev` fails on Windows

Run the backend and frontend in separate PowerShell windows:

**Window 1 (backend):**
```powershell
cd backend
npm install
npm run dev
```

**Window 2 (frontend):**
```powershell
cd frontend
npm install
npm run dev
```


### If you previously saw `better-sqlite3` / Visual Studio build errors

That old issue is now removed in this version. The backend now uses Node's built-in `node:sqlite`, so you **do not** need Visual Studio C++ tools for DB install.

If you still have old modules cached, run:

```powershell
Remove-Item -Recurse -Force backend\node_modules, frontend\node_modules
Remove-Item -Force backend\package-lock.json, frontend\package-lock.json
npm run install:all
```

### Resetting all data on Windows

Use the **Reset All Data** button in the Stats tab, or delete `backend\data\times_tables.db` while the app is stopped.

## Single-EXE mode (Windows)

Yes — the app can be packaged as a **single `.exe`** so you can double-click to run it.

### What it does
- Bundles the backend server into one executable.
- Bundles the built frontend inside the same executable.
- Starts one local server (default `http://localhost:4000`) and opens the browser automatically.
- Stores the SQLite database in a `data` folder next to the `.exe`.

### Build the EXE (on Windows)

From project root in PowerShell:

```powershell
npm install
npm run install:all
npm run build:exe
```

Output:
- `dist\DaisyTimesTables.exe`

### Run it

Double-click `dist\DaisyTimesTables.exe`.

If the browser does not open automatically, open:
- `http://localhost:4000`

### Notes
- First launch may trigger a Windows SmartScreen prompt because this is an unsigned local executable.
- To keep all history, do not delete the `data` folder next to the executable.

In development, Vite proxies `/api` calls to the backend on port `4000`, so the frontend and backend work together without CORS issues.

## API routes

- `GET /api/health` – health check
- `POST /api/sessions` – create a session
  - body: `{ plannedQuestions }`
- `POST /api/sessions/:id/complete` – finish session with duration
  - body: `{ completedQuestions, endedAt }`
- `POST /api/answers` – save answer record
  - body: `{ sessionId, factorA, factorB, submittedAnswer, responseTimeMs, answeredAt }`
- `GET /api/stats` – fetch overall/fact/session/day stats
- `POST /api/reset` – delete all sessions and answers

## Data model explanation

### `sessions`
Stores one practice session:
- planned question count
- completed question count
- start timestamp
- end timestamp
- total duration in milliseconds

### `answers`
Stores one answered question:
- raw factors (`factor_a`, `factor_b`)
- canonical factors (`canonical_a`, `canonical_b`) using min/max so `8×9` and `9×8` aggregate together
- question text
- correct answer
- submitted answer
- correctness (`is_correct`)
- response time in milliseconds
- session ID and answer timestamp

## Acceptance criteria checklist

- [x] I can choose 5, 10, 15, 20, or 25 questions.
- [x] I can answer with the on-screen numpad and submit with Enter.
- [x] Each question is timed and stored.
- [x] Session duration is stored.
- [x] I can review average times per multiplication fact later.
- [x] I can reset all stored data with one button.

