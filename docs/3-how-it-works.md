# How the App Works

## 1. Big picture

```
Browser (React pages and forms)
   |   fetch() with JSON, see lib/callApi.js
   v
API routes (app/api/.../route.js)
   |   1) logged in?      getUserId()     in lib/apiHelpers.js
   |   2) read the body   readJson()      in lib/apiHelpers.js
   |   3) valid data?     Zod schemas     in lib/validators.js
   |   4) save / read     prisma          in lib/db.js
   |   5) tell Google     push...()       in lib/google/   (only if Google is connected)
   v
MySQL database "studyplanner" (tables are in prisma/schema.prisma)
```

## 2. Two ways data moves

### A. Showing a page (reading)

Pages like the Dashboard, Today and Progress run **on the server first**. For example
`app/(app)/page.js` reads the database with Prisma, then passes the results to the
`Dashboard` component that the browser shows. The page arrives already filled in.

### B. Changing data (writing through the API)

When the user submits a form or clicks a button:

1. The form calls `callApi("/api/tasks", "POST", { ...data })` (from `lib/callApi.js`).
2. The API route checks the login, reads the body, and validates it with Zod.
3. If something is wrong it answers with an error code and messages, for example
   `400 { errors: { title: "Task name is required." } }`. The form shows it under the field.
4. If it is fine, Prisma saves it to MySQL, and (if the user connected Google) the same change
   is sent to Google. The API answers `201 { ok: true, task }`.
5. The page calls `router.refresh()`, which reloads the data (way A) so the change shows up.

## 3. Example: adding a task

| Step | File | What happens |
|------|------|--------------|
| 1 | `components/forms/TaskForm.js` | User fills in the form and clicks **Save Task** |
| 2 | `components/forms/TaskForm.js` | Quick check that the task name isn't empty |
| 3 | `lib/callApi.js` | Sends `POST /api/tasks` with the form data as JSON |
| 4 | `app/api/tasks/route.js` | `getUserId()` gets the user from the login cookie. No user = `401` |
| 5 | `app/api/tasks/route.js` | `readJson()` reads the body. Broken JSON = `400` |
| 6 | `lib/validators.js` | `taskSchema` checks the title, priority, date and lengths |
| 7 | `lib/subjects.js` | Finds the subject by name, or creates it if it's new |
| 8 | `app/api/tasks/route.js` | `prisma.task.create(...)` inserts a row in the `tasks` table |
| 9 | `lib/google/pushTasks.js` | If Google is connected, creates the same task in Google Tasks |
| 10 | `app/api/tasks/route.js` | Answers `201` with the new task as JSON |
| 11 | `components/forms/TaskForm.js` | Goes back to the dashboard and refreshes the data |

## 4. Login

**Register:** `app/(auth)/register/page.js` calls `POST /api/register`

1. The API validates the name, email and password.
2. It checks the email isn't taken yet.
3. It turns the password into a **bcrypt hash** and saves the user. The real password is never stored.
4. The page logs the user in right after.

**Log in with email:** `components/auth/LoginForm.js` calls Auth.js, which runs `lib/auth.js`

1. The page calls `signIn("credentials", { email, password })`.
2. Auth.js runs `authorize()` in `lib/auth.js`. It finds the user by email and checks the
   password against the saved hash with `bcrypt.compare`.
3. If it matches, Auth.js sets a **signed cookie (JWT)** that says who the user is.

**Log in with Google:** `signIn("google")` sends you to Google. You agree to share your
profile, Calendar and Tasks. Google sends you back to `/api/auth/callback/google`, and Auth.js
saves Google's tokens in the `accounts` table. If you were already logged in with email,
the Google account is **linked** to that account ("Connect Google").

**Protecting pages and the API**

- Pages in `app/(app)/` check `auth()` and send logged-out users to `/login`.
- Every API route calls `getUserId()`. Nobody logged in = `401 Not signed in`.

## 5. Google sync (the third-party API)

Everything that talks to Google is in `lib/google/`.

**Pull (Google -> our database):** the sync bar at the bottom of the dashboard calls
`POST /api/calendar/sync` when the page opens and then every few minutes.

- `syncCalendar.js` downloads Calendar events. The first time it takes 30 days back to
  90 days ahead; after that it sends a **sync token**, and Google returns only what changed.
- `syncTasks.js` downloads tasks from every Google Tasks list, only those changed since the last sync.
- `mergeTaskEvents.js` fixes one Google quirk: a task made inside Google Calendar arrives
  twice (as an event and as a task), so the two are joined into one task.

**Push (our database -> Google):** every API route that changes a task or event calls a
`push...()` function right after saving (`pushTasks.js`, `pushEvents.js`). These never throw:
if Google is down, the change is still saved in our database.

**Tokens:** `client.js` gives Google's `googleapis` package the user's access token and
refresh token. The access token expires after about an hour; googleapis gets a new one with
the refresh token, and we save it.

## 6. Security (simple version)

| Risk | What we do |
|------|------------|
| Stolen passwords | Only bcrypt hashes are saved |
| Pretending to be another user | The user id always comes from the login cookie, never from the request body |
| Editing someone else's data | Every query includes `userId`, so it only finds your own rows |
| Bad input | Zod checks every request. Prisma builds safe queries (no SQL injection) |
| Dangerous uploads | Only listed file types, max 10 MB, random file names, files kept outside `/public` and served only to their owner |
| Leaking secrets | Database password, login secret and Google keys are in `.env`, which isn't uploaded to GitHub |

## 7. Folder guide

```
app/
  layout.js                    outer html for every page, dark mode script
  globals.css                  global colors + Tailwind
  (auth)/                      pages for logged-out users
    layout.js                  logged in? go to the dashboard
    login/page.js              reads ?error= and shows LoginForm
    register/page.js
  (app)/                       pages for logged-in users only
    layout.js                  not logged in? go to /login. Holds the study timer.
    page.js                    dashboard (reads data on the server)
    today/page.js              Today page
    progress/page.js           Progress page
    resources/page.js          Resource Center
    settings/page.js           profile + settings
    tasks/new, tasks/[id]/edit add / edit task
    events/new, events/[id]/edit add / edit event
    study/new/page.js          log study time by hand
  api/                         our REST API (see docs/4-api-reference.md)
    health, register, auth/[...nextauth]
    tasks, tasks/[id], tasks/[id]/notes
    events, events/[id], events/[id]/notes
    study-sessions, study-sessions/start, study-sessions/active,
      study-sessions/[id], study-sessions/[id]/stop
    resources, resources/upload, resources/[id], resources/[id]/file
    settings
    calendar/sync, calendar/merge

components/
  dashboard/   Dashboard.js (main screen), Calendar.js, TaskList.js, SyncBar.js
  today/       TodayView.js
  progress/    ProgressView.js
  resources/   ResourceLibrary.js
  study/       StudyTimerProvider.js (timer logic), StudyTimerBar.js (floating timer), TimerCard.js
  forms/       FormPage.js (shared frame), Field.js, TaskForm.js, EventForm.js, StudyForm.js, ExamCheckbox.js
  auth/        LoginForm.js, AuthLayout.js, GoogleButton.js, PasswordInput.js
  common/      used all over: DetailPanel.js (side panel), Alert, BackLink, UserAvatar,
               GoogleBadge, ResourceBadge, Providers, ThemeProvider

lib/
  callApi.js        browser: calls our API, always returns { ok, data }
  apiHelpers.js     server: login check, body reading, standard error responses
  validators.js     every Zod rule
  auth.js           Auth.js setup (email/password + Google)
  db.js             connects Prisma to MySQL
  constants.js      default timezone, day/minute in milliseconds
  dayKeys.js        "what day is it?" in the user's timezone
  calendar.js       date helpers for the calendar (browser)
  today.js          the maths behind the Today page
  progress.js       weekly goal, streaks, minutes per subject
  format.js         75 -> "1h 15m", file sizes, clock text
  ui.js             shared Tailwind classes, priority colors
  subjects.js       finds or creates a subject by name
  resources.js      uploads and Drive links: allowed types, safe paths, cleanup
  studyTimer.js     shared by the study timer routes
  google/           the Google API code (see section 5)

prisma/
  schema.prisma     database design (tables + relations)
  migrations/       SQL that creates and changes the tables

scripts/
  setup.mjs         `npm run setup` (creates .env, checks MySQL, creates the tables) and the
                    database check that runs before every `npm run dev`

prisma.config.ts    tells Prisma where the schema is and which database to use
.env.example        template for your own .env
```
