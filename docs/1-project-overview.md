# Project Overview

## What is the Study Planner?

The Study Planner is a web app that helps a student plan their study week in one place.
A student can:

- create an account and log in (email + password, or Google)
- add tasks with a subject, due date and priority (High, Med, Low), and mark exams
- mark tasks as done (with Undo), edit them, or delete them
- add, edit and delete calendar events such as exams, classes or meetings
- see tasks, events and study time on a weekly or monthly calendar
- see a **Today** page: what is overdue, what is due today, the exam countdown, and the next 7 days
- time their studying with a **study timer**, or log minutes by hand
- follow their **progress**: weekly goal, study streak, minutes per day and per subject
- attach **resources** (Google Drive links or uploaded files) to tasks and events
- keep everything in sync with **Google Calendar** and **Google Tasks**

## What is the main goal?

The goal of this project is to **build working API connections**:

1. **Front end to our back end.** The pages send requests to our own REST API
   (for example `POST /api/tasks`) and get JSON back.
2. **Back end to database.** The API checks the request, then saves or reads the data
   in a MySQL database using Prisma.
3. **Back end to a third-party API.** The server talks to Google's APIs to copy events and
   tasks in both directions.

```
Browser (React pages)  -->  our API (app/api)  -->  Prisma  -->  MySQL
                                   |
                                   +-->  Google APIs (lib/google)
```

## Does it use a third-party API?

**Yes: three Google APIs**, through Google's official `googleapis` package.

| Google API | What we use it for | Our code |
|------------|--------------------|----------|
| **Google OAuth 2.0 / Sign-In** | "Continue with Google", and getting permission to use the two APIs below | `lib/auth.js` (Auth.js Google provider) |
| **Google Calendar API v3** | Download events (only the changes, using sync tokens), and create / edit / delete events you make in the app | `lib/google/syncCalendar.js`, `lib/google/pushEvents.js` |
| **Google Tasks API v1** | Download tasks from all your lists, and create / edit / complete / delete tasks you make in the app | `lib/google/syncTasks.js`, `lib/google/pushTasks.js` |

Not third-party API calls:

- **Google Drive links** are only checked (must be on drive.google.com or docs.google.com)
  and saved. We do not call the Drive API.
- The **Inter font** is downloaded by Next.js once, at build time, and served from our own server.

## What works now

| Feature | Status | Where |
|---------|--------|-------|
| Register, log in, log out | Working | `/api/register`, Auth.js |
| Google sign-in, and "Connect Google" for email accounts | Working (needs Google keys in `.env`) | `lib/auth.js` |
| Tasks: add, edit, complete, delete, exams | Working | `/api/tasks` |
| Events: add, edit, delete, exams | Working | `/api/events` |
| Weekly and monthly calendar | Working | `components/dashboard/Calendar.js` |
| Today page | Working | `/today`, `lib/today.js` |
| Study timer and manual study log | Working | `/api/study-sessions` |
| Progress page, weekly goal, streak | Working | `/progress`, `lib/progress.js` |
| Resource Center (Drive links and file uploads) | Working | `/api/resources`, `/resources` |
| Google Calendar + Tasks sync (both ways, automatic) | Working (needs Google keys) | `/api/calendar/sync`, `lib/google/` |
| Settings saved to the account (dark mode, auto-sync) | Working | `/api/settings` |
| Health check | Working | `/api/health` |

## Technologies used

| Part | Technology | What it does for us |
|------|-----------|---------------------|
| Framework | **Next.js 16** (App Router) | Pages and the API live in one project |
| User interface | **React 19** | Builds the screens from components |
| Styling | **Tailwind CSS 4** | Styles written as class names, for example `bg-white` |
| Login | **Auth.js (NextAuth v5)** | Email/password and Google login, the login cookie |
| Password safety | **bcryptjs** | Turns passwords into hashes before saving |
| Input checking | **Zod** | Checks that data sent to the API is valid |
| Database access | **Prisma 7** | Lets us write `prisma.task.create(...)` instead of raw SQL |
| Database | **MySQL / MariaDB** | Stores users, tasks, events, study sessions, resources |
| Google APIs | **googleapis** | Google's official client for Calendar and Tasks |

## Why we chose these

- **Next.js** lets one project hold both the pages and the API, so there is only one app to run.
- **Prisma** keeps the database design in one readable file (`prisma/schema.prisma`)
  and protects against SQL injection because it builds the queries for us.
- **Zod** gives clear error messages that we can show right under each form field.
- **Auth.js** is the standard login library for Next.js, and it handles Google's OAuth flow for us.
- **googleapis** is Google's own library: it adds our tokens to every request and renews them when they expire.
- **MySQL** is what we learned in class and it runs locally with XAMPP.
