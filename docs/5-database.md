# Database

The database is **MySQL** (or MariaDB from XAMPP) and is named `studyplanner`.
We describe the tables in `prisma/schema.prisma`. Prisma turns that file into SQL
(the files in `prisma/migrations`) and gives us easy functions like `prisma.task.findMany()`.

## Tables

| Table | What it stores |
|-------|----------------|
| `users` | Accounts: name, email, password hash, settings (timezone, dark mode, auto-sync, weekly goal) |
| `accounts` | Google logins linked to a user, with the tokens used to call Google's APIs |
| `subjects` | Subject names like "Web Development", one list per user |
| `tasks` | To-do items: title, notes, priority, status, due date, exam flag, Google Tasks ids |
| `events` | Calendar events: title, start, end, exam flag, Google Calendar ids |
| `study_sessions` | Study time: start, end, minutes, linked task. No end yet = the timer is running |
| `resources` | Attachments of a task or event: Google Drive links and uploaded files |
| `sync_states` | How far each Google sync got (sync token / last sync time) |
| `sessions`, `verification_tokens` | Required by Auth.js but unused, because our login is a cookie (JWT) |

## How the tables connect

```mermaid
erDiagram
  users ||--o{ accounts : "logs in with"
  users ||--o{ tasks : has
  users ||--o{ subjects : has
  users ||--o{ events : has
  users ||--o{ study_sessions : has
  users ||--o{ resources : has
  users ||--o{ sync_states : has
  subjects |o--o{ tasks : groups
  subjects |o--o{ events : groups
  subjects |o--o{ study_sessions : groups
  tasks |o--o{ study_sessions : "studied for"
  tasks |o--o{ resources : "attached to"
  events |o--o{ resources : "attached to"
```

In words:

- One **user** has many tasks, subjects, events, study sessions and resources.
- A **task**, **event** or **study session** can belong to one **subject** (optional).
- A **study session** can be linked to one **task** (optional).
- A **resource** is attached to one task **or** one event.

## Main columns

**users**

| Column | Type | Notes |
|--------|------|-------|
| id | text (cuid) | Primary key |
| name, email | text | Email is unique, so no two accounts share it |
| passwordHash | text or null | bcrypt hash. Null for accounts made with Google |
| timezone | text | Default `Asia/Manila`. Decides what "today" means |
| darkMode, autoSync, autoSyncMinutes | various | Settings page |
| weeklyGoalMin | number | Weekly study goal in minutes (default 600 = 10 h) |

**tasks**

| Column | Type | Notes |
|--------|------|-------|
| id, userId, subjectId | text | Owner and optional subject |
| title, notes | text | |
| priority | `HIGH`, `MED`, `LOW` | Default `MED` |
| status | `TODO`, `DONE` | Default `TODO` |
| dueAt, completedAt | date or null | `completedAt` is set when marked done |
| isExam | yes/no | Shows in the exam countdown |
| source | `LOCAL` or `GTASKS` | `GTASKS` = imported from Google Tasks |
| googleTaskListId, googleTaskId | text or null | Set when the task is linked to Google Tasks |
| linkedGoogleEventId | text or null | Set when it was merged with a Calendar event |

**events**

| Column | Type | Notes |
|--------|------|-------|
| id, userId, subjectId | text | Same idea as tasks |
| title, description | text | |
| startAt, endAt, allDay | date / yes-no | |
| isExam | yes/no | Shows in the exam countdown |
| source | `LOCAL` or `GCAL` | `GCAL` = imported from Google Calendar |
| googleCalendarId, googleEventId, etag | text or null | Set when linked to Google Calendar |
| deletedAt | date or null | Set = deleted (hidden). See "soft delete" below |
| mergedIntoTaskId | text or null | Set when this event was joined into a task |

**study_sessions**

| Column | Type | Notes |
|--------|------|-------|
| id, userId, subjectId, taskId | text | |
| startedAt, endedAt | date | `endedAt` empty = timer still running |
| durationMin | number | Minutes studied |

**resources**

| Column | Type | Notes |
|--------|------|-------|
| id, userId, subjectId, taskId, eventId | text | |
| provider | `DRIVE`, `LOCAL`, `LINK` | Drive link, uploaded file, other link |
| title, url | text | |
| originalName, mimeType, sizeBytes, storagePath | various | Only for uploaded files. `storagePath` is never sent to the browser |

## What happens when something is deleted

| If you delete... | Then... |
|------------------|---------|
| a user | all their rows in every table are deleted too (`Cascade`) |
| a task | its resources are deleted, including the files on disk; its study sessions stay, with `taskId` emptied (`SetNull`) |
| an event made in the app | the row and its resources are deleted |
| an event linked to Google | it is deleted in Google, and here only `deletedAt` is set ("soft delete"). The row stays so the next sync doesn't import it again |
| a subject | tasks and events stay, but their `subjectId` becomes empty (`SetNull`) |

## Migrations

A migration is a SQL file that changes the database. Ours are in `prisma/migrations`:

| Migration | What it did |
|-----------|-------------|
| `20261025004837_init` | Created all the tables |
| `20261025011939_add_password_hash` | Added `passwordHash` to `users` |
| `20261117040338_add_google_tasks` | Added the Google Tasks columns to `tasks` |
| `20261117041637_autosync_one_minute` | Changed the default auto-sync to every 1 minute |
| `20261119053159_resources_on_tasks_events` | Let resources belong to a task or an event |
| `20261120002133_weekly_goal` | Added `weeklyGoalMin` to `users` |
| `20261120020712_add_is_exam` | Added `isExam` to `tasks` and `events` |
| `20261123023250_merge_task_events` | Added the columns used to merge Calendar tasks |

**Apply them:** you don't have to do it by hand. `npm run setup` applies them the first time,
and `npm run dev` applies any new ones before it starts (both run `prisma migrate deploy` inside
`scripts/setup.mjs`). `migrate deploy` even creates the `studyplanner` database if it's missing.

**Change the design:** edit `prisma/schema.prisma`, then run

```bash
npx prisma migrate dev --name describe_the_change
```

This creates a new migration file and applies it. Commit the new folder so teammates get it.

**Look at the data:** run `npx prisma studio` to open a simple website where you can
browse and edit the tables.
