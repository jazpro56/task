# Personal Dashboard

A full-stack personal productivity website to schedule tasks (jogging, TikTok, Forex + journal), track income/expenses with alerts, manage academic tasks, write diary entries, and sync scheduled tasks to Google Calendar.

## Stack

- **Frontend**: React 18 + Vite + Tailwind CSS + React Router + Axios + Lucide icons
- **Backend**: Node.js + Express + MongoDB (Mongoose) + JWT auth
- **Integrations**: Google Calendar API (OAuth2)

## Features

| Module | What it does |
|--------|--------------|
| **Tasks** | Schedule jogging, TikTok time, Forex sessions, academic work, diary plans. Optional duration + start time. |
| **Forex Journal** | Log trades (pair, direction, entry/exit, lots, P&L, strategy, notes) + win/loss summary. |
| **Finance** | Income & expense tracking. Automatic **alert** when an expense exceeds your threshold (default $50). |
| **Academic** | Assignments with due dates, subjects, priority, overdue highlighting. |
| **Diary** | Daily entries with mood tracking. |
| **Alerts** | Central inbox for expense warnings, task reminders, etc. |
| **Google Calendar** | When you create a scheduled task and have connected Google, it creates a calendar event with 15-min & 5-min reminders. |

## Project structure

```
personal-dashboard/
├── server/                 # Express API
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   ├── index.js
│   ├── package.json
│   └── .env.example
└── client/                 # React (Vite)
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── pages/
    │   ├── services/
    │   ├── App.jsx
    │   └── main.jsx
    ├── package.json
    └── vite.config.js
```

## Setup

### 1. MongoDB

You already have a connection string. Copy it into the server env file.

### 2. Server

```bash
cd personal-dashboard/server
cp .env.example .env
# Edit .env and paste your MONGODB_URI, set a JWT_SECRET, etc.
npm install
npm run dev          # or: npm start
```

Server runs on **http://localhost:5000**.

### 3. Client

```bash
cd personal-dashboard/client
npm install
npm run dev
```

App runs on **http://localhost:5173** (proxies `/api` to the server).

### 4. Google Calendar (optional but recommended)

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project → Enable **Google Calendar API**.
3. Create **OAuth 2.0 Client ID** (Web application).
4. Add authorized redirect URI:  
   `http://localhost:5000/api/auth/google/callback`
5. Copy Client ID & Client Secret into `server/.env`:

```env
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxx
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
CLIENT_URL=http://localhost:5173
```

6. In the app → **Settings** → **Connect Google Calendar**.

## Environment variables (server/.env)

```env
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/personal-dashboard?retryWrites=true&w=majority
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRE=7d
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
CLIENT_URL=http://localhost:5173
```

## API overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |
| GET | `/api/auth/google` | Get Google OAuth URL |
| POST | `/api/auth/google/tokens` | Save Google tokens |
| GET/POST | `/api/tasks` | List / create tasks |
| GET | `/api/tasks/forex/journal` | Forex journal + summary |
| GET/POST | `/api/transactions` | List / create transactions |
| GET | `/api/transactions/summary/monthly` | Monthly finance summary |
| GET | `/api/alerts` | List alerts |

All routes except register/login require `Authorization: Bearer <token>`.

## First run

1. Start server + client.
2. Open http://localhost:5173 → Register an account.
3. Create some tasks (jogging / TikTok / Forex).
4. Log a few expenses — if amount ≥ threshold you get an alert.
5. (Optional) Connect Google Calendar in Settings.

Enjoy your personal command center!
