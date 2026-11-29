# Defense Guide

A short demo plan and simple answers to questions the panel may ask.

## Before the defense

1. Start MySQL (XAMPP Control Panel, click **Start** next to MySQL).
2. In the project folder run `npm install`, then `npm run dev` (it updates the database by itself).
3. Open http://localhost:3000/api/health and confirm `"ok": true`.
4. Have one account ready, or be ready to register a new one live.
5. For the Google part: make sure `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are in `.env`,
   and that the Google account you will use is added as a **test user** (see docs/2-how-to-run.md).

## Demo plan (about 8 minutes)

| # | Show | Say |
|---|------|-----|
| 1 | http://localhost:3000/api/health | "This proves our API is connected to the MySQL database." |
| 2 | Register a new account | "The form calls `POST /api/register`. The password is saved as a bcrypt hash." |
| 3 | Quick add a task in the sidebar, press Enter | "This sends `POST /api/tasks`. The API checks the login, validates the data, and saves it." |
| 4 | **+ Add Task** with subject, due date, High priority, "This is an exam" | "Same endpoint, more fields. It appears on the calendar and in the exam countdown." |
| 5 | Submit a form with the name empty | "Validation happens in the browser and again on the server with Zod." |
| 6 | Edit the task, then click the circle to finish it, then Undo | "Edit uses `PUT`, finishing uses `PATCH /api/tasks/:id`." |
| 7 | **+ Add Event**, then open it and edit it | "`POST` and `PUT /api/events`. The end time must be after the start time." |
| 8 | Open a task, attach a Drive link and upload a PDF | "`POST /api/resources` and `/api/resources/upload`. Files are only served to their owner." |
| 9 | Start the study timer, change page, stop it | "The running timer is a database row, so it survives page changes and refreshes." |
| 10 | **Today view** and **View progress details** | "Both are calculated on the server in the user's own timezone." |
| 11 | **Connect Google**, then **Sync now** | "This is the third-party API: we pull from and push to Google Calendar and Google Tasks." |
| 12 | Add a task in the app, show it in Google Tasks | "Every change in the app is pushed to Google right after it is saved." |
| 13 | Open http://localhost:3000/api/tasks in a new tab | "This is the raw JSON our API returns." |
| 14 | Open phpMyAdmin or `npx prisma studio` | "Here are the same rows saved in the database." |
| 15 | Log out, then open http://localhost:3000/api/tasks | "Without a login the API answers `401 Not signed in`." |

## Questions you may be asked

**What is an API?**
A set of URLs that a program can call to send or get data. Our front end calls our own
API (for example `POST /api/tasks`) and gets JSON back. Our server in turn calls Google's APIs.

**Do you use a third-party API?**
Yes, three from Google: **Google Sign-In (OAuth 2.0)**, the **Google Calendar API** and the
**Google Tasks API**, through Google's official `googleapis` package. The code is in `lib/google/`.
Google Drive links are only checked and saved; we don't call the Drive API.

**How does the Google connection work?**
When you sign in with Google, you agree to let our app manage your calendar events and tasks.
Google gives us an access token (about 1 hour) and a refresh token (long-lived), which Auth.js
saves in the `accounts` table. `lib/google/client.js` gives both to googleapis, which adds them
to every request and renews the access token by itself.

**How does sync avoid downloading everything every time?**
For Calendar we save Google's **sync token** in `sync_states`; the next request sends it and
Google returns only the changes. For Tasks we send `updatedMin` = the time of the last sync.

**What is REST? Is your API RESTful?**
REST means using URLs for things (resources) and HTTP methods for actions.
We use `GET` to read, `POST` to create, `PUT` to edit, `PATCH` to change one field,
and `DELETE` to remove, for example all on `/api/tasks` and `/api/tasks/:id`.

**Where is the API in your code?**
In `app/api`. Each folder is a URL and each `route.js` exports functions named after the
HTTP method, like `export async function POST(request)`.

**How does the front end talk to the API?**
Through one helper, `lib/callApi.js`. It uses `fetch()`, sends JSON, and returns
`{ ok, data }` so every form handles success and errors the same way.

**How does the API talk to the database?**
Through Prisma (`lib/db.js`). Instead of writing SQL by hand, we call functions like
`prisma.task.create({ data })`, and Prisma sends safe SQL to MySQL.

**What does each status code mean?**
`200` OK, `201` created, `400` bad data, `401` not logged in, `404` not found,
`409` conflict (email already used, or a timer is already running), `500` server problem.

**How do you validate input?**
Twice. The browser does quick checks so the user gets fast feedback.
The server checks again with Zod (`lib/validators.js`) because a request can be sent
without using our forms, so the server must never trust the browser.

**How are passwords stored?**
As a bcrypt hash with cost 12 (`app/api/register/route.js`). A hash cannot be turned back
into the password. At login we use `bcrypt.compare` to check it.

**How does the app remember who is logged in?**
Auth.js puts a signed cookie (JWT) in the browser after login. Every request sends it back.
The server reads it with `auth()` and gets the user id.

**Can a user see or change another user's data?**
No. The user id always comes from the login cookie, and every database query includes
`userId`. If someone tries another person's task id, they get `404`.

**How are uploads kept safe?**
Only listed file types (decided from the extension), at most 10 MB, saved under a random name
in `storage/uploads` (outside `/public`), and served only through a route that checks the owner.

**What happens if Google is down?**
The change is still saved in our database. The push functions catch the error and only print it,
and the next sync catches up.

**What happens if the database is off?**
The API catches the error, logs it in the terminal, and answers
`500 Something went wrong. Try again.` The health check shows `"database": "not reachable"`.

**What is a migration?**
A SQL file that creates or changes tables. `prisma migrate deploy` applies them (our `npm run setup`
and `npm run dev` run it automatically),
so every teammate gets the exact same tables.

**Why does the dashboard not call the API to load data?**
The dashboard page runs on the server, so it can read the database directly with Prisma.
That is faster and simpler. The API is used for actions from the browser.
The same data is also available as JSON at `GET /api/tasks` and `GET /api/events`.

**Why is "today" calculated with a timezone?**
The server could be anywhere. 11 PM Monday in Manila is still Monday afternoon in London, so
we work out each day in the user's saved timezone (`lib/dayKeys.js`).

**What is the `.env` file?**
It holds private settings: the database address, the login secret and the Google keys. It is
ignored by Git, so secrets are never uploaded. `.env.example` shows what it should contain.

## Limitations and next steps

- Google's consent screen is in "testing" mode, so only Google accounts added as test users can connect.
- All-day events from Google can be edited here, but the change is not sent back to Google.
- The Calendar task merge pairs items by title and time, because Google doesn't link them.
- Put the app online (for example on Vercel with a hosted MySQL database and cloud file storage).
