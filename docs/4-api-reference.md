# API Reference

All endpoints live under `http://localhost:3000/api`. They send and receive **JSON**.
Except for `/api/health` and `/api/register`, you must be **logged in**.
The login is read from the cookie that the browser sends automatically.

## Summary

| Method | URL | What it does | Login needed |
|--------|-----|--------------|:------------:|
| GET | `/api/health` | Checks the database connection | No |
| POST | `/api/register` | Creates an account | No |
| GET / POST | `/api/auth/...` | Login, logout, session (handled by Auth.js) | No |
| GET | `/api/tasks` | Lists your tasks | Yes |
| POST | `/api/tasks` | Creates a task | Yes |
| GET | `/api/tasks/:id` | One task with its resources (side panel) | Yes |
| PATCH | `/api/tasks/:id` | Marks a task done or not done | Yes |
| PUT | `/api/tasks/:id` | Edits a task | Yes |
| DELETE | `/api/tasks/:id` | Deletes a task and its uploaded files | Yes |
| PUT | `/api/tasks/:id/notes` | Saves a task's notes | Yes |
| GET | `/api/events` | Lists your calendar events | Yes |
| POST | `/api/events` | Creates a calendar event | Yes |
| GET | `/api/events/:id` | One event with its resources | Yes |
| PUT | `/api/events/:id` | Edits an event | Yes |
| DELETE | `/api/events/:id` | Deletes an event and its uploaded files | Yes |
| PUT | `/api/events/:id/notes` | Saves an event's notes (description) | Yes |
| POST | `/api/study-sessions` | Logs study time typed by hand | Yes |
| POST | `/api/study-sessions/start` | Starts the study timer | Yes |
| GET | `/api/study-sessions/active` | The running timer, or `null` | Yes |
| POST | `/api/study-sessions/:id/stop` | Stops the timer and saves the minutes | Yes |
| DELETE | `/api/study-sessions/:id` | Throws away a running timer | Yes |
| POST | `/api/resources` | Attaches a Google Drive link | Yes |
| POST | `/api/resources/upload` | Uploads a file (multipart form) | Yes |
| GET | `/api/resources/:id/file` | Opens an uploaded file (owner only) | Yes |
| DELETE | `/api/resources/:id` | Removes an attachment | Yes |
| GET | `/api/settings` | Your settings | Yes |
| PATCH | `/api/settings` | Saves one or more settings | Yes |
| GET | `/api/calendar/sync` | Google connection status and last sync time | Yes |
| POST | `/api/calendar/sync` | Syncs with Google Calendar and Google Tasks now | Yes |
| POST | `/api/calendar/merge` | One-time cleanup of duplicate Google Calendar tasks | Yes |

## Status codes we use

| Code | Meaning | Example |
|------|---------|---------|
| 200 | OK | The list or update worked |
| 201 | Created | A new task, event, account or study session was saved |
| 400 | Bad request | Missing title, end time before start, broken JSON |
| 401 | Not signed in | Calling `/api/tasks` while logged out |
| 404 | Not found | The task does not exist or is not yours |
| 409 | Conflict | The email is already registered, or a study timer is already running |
| 500 | Server error | The database is down |

When a field is wrong, the answer looks like this, so the form can show each message
under the right input:

```json
{ "errors": { "title": "Task name is required." } }
```

Other errors look like this:

```json
{ "message": "Not signed in." }
```

---

## How to test the API yourself

**GET requests:** log in, then open the URL in the browser, for example
http://localhost:3000/api/tasks.

**Other requests:** log in, press **F12**, open the **Console** tab, and paste:

```js
await fetch("/api/tasks", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ title: "Test from console", priority: "HIGH" }),
}).then((r) => r.json());
```

Refresh the dashboard and the new task appears.

---

## GET `/api/health`

Checks that the API can talk to the database.

**Response 200**
```json
{ "ok": true, "database": "connected", "users": 3 }
```

**Response 500**
```json
{ "ok": false, "database": "not reachable", "message": "Check DATABASE_URL in .env and that MySQL is running." }
```

---

## POST `/api/register`

Creates a new account. The password is saved only as a bcrypt hash.

**Body**
```json
{ "name": "Juan Dela Cruz", "email": "juan@school.edu", "password": "secret123" }
```

| Field | Rule |
|-------|------|
| name | required, up to 80 characters |
| email | must look like an email, saved in lowercase |
| password | 8 to 72 characters |

**Responses:** `201 { "ok": true }`, `400` (invalid fields), `409` (email already used).

---

## `/api/auth/...` (Auth.js)

These are created by Auth.js in `app/api/auth/[...nextauth]/route.js`. We do not call them
by hand. The pages use `signIn()` and `signOut()` from `next-auth/react`, which call:

| URL | Used for |
|-----|----------|
| `POST /api/auth/callback/credentials` | Logging in with email and password |
| `POST /api/auth/signin/google` | Starting "Continue with Google" |
| `GET /api/auth/callback/google` | Where Google sends the user back after they agree |
| `GET /api/auth/session` | Getting the logged-in user |
| `POST /api/auth/signout` | Logging out |

---

## GET `/api/tasks`

Lists all your tasks, newest first, with the subject name.

**Response 200**
```json
{
  "tasks": [
    {
      "id": "cmw670ndu0003u0v4f5d900ek",
      "title": "Finish API documentation",
      "notes": "Explain each endpoint.",
      "priority": "HIGH",
      "status": "TODO",
      "dueAt": "2026-11-09T02:00:00.000Z",
      "subject": { "name": "Integrative Programming" }
    }
  ]
}
```

---

## POST `/api/tasks`

Creates a task.

**Body**
```json
{
  "title": "Finish API documentation",
  "subject": "Integrative Programming",
  "dueAt": "2026-11-09T02:00:00.000Z",
  "priority": "HIGH",
  "notes": "Explain each endpoint."
}
```

| Field | Rule |
|-------|------|
| title | required, up to 191 characters |
| priority | `HIGH`, `MED` or `LOW` |
| subject | optional, up to 60 characters. A new subject is created if it does not exist yet |
| dueAt | optional ISO date, or `""` for no due date |
| notes | optional, up to 5000 characters |

**Responses:** `201 { "ok": true, "task": { ... } }`, `400`, `401`.

---

## PATCH `/api/tasks/:id`

Marks a task done or not done. `completedAt` is set to now when it becomes done.

**Body**
```json
{ "status": "DONE" }
```

`status` must be `TODO` or `DONE`.

**Responses:** `200 { "ok": true }`, `400`, `401`, `404`.

---

## PUT `/api/tasks/:id`

Edits a task. The body is the same as **POST `/api/tasks`**.

**Responses:** `200 { "ok": true }`, `400`, `401`, `404`.

---

## DELETE `/api/tasks/:id`

Deletes a task. No body.

**Responses:** `200 { "ok": true }`, `401`, `404`.

> For PATCH, PUT and DELETE, the query always includes your user id.
> If the id belongs to someone else, the answer is `404`, as if the task did not exist.

---

## GET `/api/events`

Lists your calendar events, earliest first.

**Response 200**
```json
{
  "events": [
    {
      "id": "cmw670yxe0004u0v4clcd9lxs",
      "title": "Project Defense",
      "startAt": "2026-11-07T01:00:00.000Z",
      "endAt": "2026-11-07T03:00:00.000Z",
      "source": "LOCAL"
    }
  ]
}
```

---

## POST `/api/events`

Creates a calendar event.

**Body**
```json
{
  "title": "Project Defense",
  "subject": "Integrative Programming",
  "description": "Room 301",
  "startAt": "2026-11-07T01:00:00.000Z",
  "endAt": "2026-11-07T03:00:00.000Z"
}
```

| Field | Rule |
|-------|------|
| title | required, up to 191 characters |
| startAt, endAt | required dates. `endAt` must be after `startAt` |
| subject | optional, up to 60 characters |
| description | optional, up to 5000 characters |

**Responses:** `201 { "ok": true, "event": { ... } }`, `400`, `401`.

---

## POST `/api/study-sessions`

Logs time spent studying.

**Body**
```json
{ "minutes": 90, "subject": "", "taskId": "cmw670ndu0003u0v4f5d900ek", "startedAt": "" }
```

| Field | Rule |
|-------|------|
| minutes | required whole number from 1 to 1440 |
| startedAt | optional ISO date. Empty means "I just finished", so it started `minutes` ago |
| taskId | optional. Must be one of your own tasks |
| subject | optional. If empty, the linked task's subject is used |

The server works out `endedAt = startedAt + minutes`.

**Responses:** `201 { "ok": true, "session": { ... } }`, `400`, `401`.

---

## The study timer

A running timer is a `study_sessions` row with no `endedAt`. Only one can run at a time.

| Request | Body | Answer |
|---------|------|--------|
| `POST /api/study-sessions/start` | `{ "taskId": "...", "subject": "" }` (both optional) | `201 { "active": { id, startedAt, taskId, title, serverNow } }`, or `409` with the timer that is already running |
| `GET /api/study-sessions/active` | none | `{ "active": { ... } }` or `{ "active": null }` |
| `POST /api/study-sessions/:id/stop` | none | `{ "ok": true, "minutes": 25 }`. Under 1 minute: `{ "discarded": true }`. Capped at 24 hours |
| `DELETE /api/study-sessions/:id` | none | `{ "ok": true }`. Only works on a running timer |

---

## Tasks and events: details, notes, edit, delete

- `GET /api/tasks/:id` and `GET /api/events/:id` return the item with its `subject` and `resources`.
- `PUT /api/tasks/:id/notes` and `PUT /api/events/:id/notes` take `{ "notes": "..." }` (max 5000 characters).
- `PUT /api/events/:id` takes the same body as `POST /api/events`.
- `DELETE /api/events/:id`: an event linked to Google is deleted there too, and hidden here (soft delete).
- Every change to a task or event linked to Google is also sent to Google.

---

## Resources (attachments)

**Attach a Drive link:** `POST /api/resources`

```json
{ "targetType": "task", "targetId": "cmw670ndu0003u0v4f5d900ek", "url": "https://docs.google.com/document/d/abc/edit", "title": "" }
```

Only `https://drive.google.com/...` and `https://docs.google.com/...` links are accepted.
An empty title becomes "Google Doc", "Google Sheet", etc.

**Upload a file:** `POST /api/resources/upload` with a multipart form: `file`, `targetType`, `targetId`.
Allowed: PDF, Word, PowerPoint, Excel, images, text, CSV, Markdown, zip. Max 10 MB.

**Open an uploaded file:** `GET /api/resources/:id/file` (only the owner). PDFs and images open
in the browser; other files download.

**Remove:** `DELETE /api/resources/:id` (also deletes the file from disk).

---

## Settings

`GET /api/settings` → `{ "settings": { darkMode, autoSync, autoSyncMinutes, weeklyGoalMin, emailNotifications } }`

`PATCH /api/settings` with any of those fields, for example `{ "darkMode": true }` or
`{ "weeklyGoalMin": 480 }` (30 to 6000). Other fields are ignored.

---

## Google sync

**`GET /api/calendar/sync`** → `{ connected, tasksConnected, lastSyncedAt, autoSync, autoSyncMinutes }`

**`POST /api/calendar/sync`** pulls Google Calendar events and Google Tasks into the database, then
merges duplicate Calendar tasks.
Answer: `{ "ok": true, "count": 3, "lastSyncedAt": "...", "needsReconnect": false, "tasksFailed": false }`.
`400` if Google is not connected.

**`POST /api/calendar/merge`**: one-time cleanup of duplicates imported in the last 30 days.
