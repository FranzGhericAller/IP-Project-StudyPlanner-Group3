# Study Planner

A web app for planning a student's study week: tasks with priorities and due dates,
a weekly/monthly calendar, a study timer, progress tracking, attachments, and two-way sync
with Google Calendar and Google Tasks.
Built for our **Integrative Programming** project, with a focus on connecting the
front end, our own REST API, a MySQL database, and a third-party API (Google).

```
Browser (React pages)  -->  our API (app/api)  -->  Prisma  -->  MySQL
                                   |
                                   +-->  Google Calendar API + Google Tasks API (lib/google)
```

## Features

- Register, log in and log out with email + password (bcrypt hashes), or with Google
- Add, edit, complete, delete tasks (with an Undo); mark tasks or events as exams
- Weekly and monthly calendar of tasks, events and study sessions
- Today page: overdue items, today's plan, exam countdown, the next 7 days, workload warnings
- Study timer (stopwatch or 25/45/60 min focus) that keeps running across pages and refreshes
- Progress page: weekly goal, study streak, minutes per day and per subject
- Resource Center: attach Google Drive links or upload files (PDF, Office, images...) to tasks and events
- Google Calendar + Google Tasks sync both ways, automatically every few minutes
- Dark mode, saved to your account
- `GET /api/health` to check the database connection

Google sign-in and sync are **optional**: without Google keys in `.env`, everything else works.

## Tech stack

Next.js 16, React 19, Tailwind CSS 4, Auth.js (NextAuth v5), Zod, Prisma 7, MySQL / MariaDB,
googleapis (Google's official Node.js client)

## Run it on your computer

**You need:** Node.js 22 or 24 LTS (at least 20.19), Git, and MySQL or MariaDB
(XAMPP is the easiest on Windows). Full guide with fixes for common problems:
**[docs/2-how-to-run.md](docs/2-how-to-run.md)**

1. **Get the code and install packages**
   ```bash
   git clone https://github.com/FranzGhericAller/IP-Project-StudyPlanner-Group3.git
   cd IP-Project-StudyPlanner-Group3
   npm install
   ```

2. **Start MySQL and create an empty database named `studyplanner`**
   (XAMPP: start MySQL, open phpMyAdmin, click New, name it `studyplanner`).

3. **Create your `.env` file** from the example

   | System | Command |
   |--------|---------|
   | Windows (PowerShell) | `Copy-Item .env.example .env` |
   | macOS / Linux | `cp .env.example .env` |

   Then open `.env` and set:
   - `DATABASE_URL`, for XAMPP: `mysql://root:@localhost:3306/studyplanner`
   - `AUTH_SECRET`, paste the output of:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
     ```

4. **Create the tables** (also run this every time you pull changes that add a migration)
   ```bash
   npx prisma migrate deploy
   ```

5. **Start the app**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000 and register an account.

## Project structure

```
app/
  (auth)/      /login and /register (logged-out users)
  (app)/       dashboard, /today, /progress, /resources, /settings, add/edit forms (logged-in users)
  api/         our REST API: tasks, events, study sessions, resources, settings, sync, auth
components/    UI pieces: dashboard/, today/, progress/, resources/, study/, forms/, auth/, common/
lib/           shared code: validation, login, database client, date maths
  google/      everything that talks to Google (the third-party API)
prisma/        database design (schema.prisma) and migrations
docs/          project documentation
```

Every file starts with a comment that explains what it does and where it is used.

## Documentation

| Document | What it covers |
|----------|----------------|
| [Project Overview](docs/1-project-overview.md) | What the app does, which APIs it uses, technologies |
| [How to Run](docs/2-how-to-run.md) | Full setup for any device, Google setup, troubleshooting |
| [How It Works](docs/3-how-it-works.md) | Request flow, login, Google sync, security, folder guide |
| [API Reference](docs/4-api-reference.md) | Every endpoint with examples |
| [Database](docs/5-database.md) | Tables, relationships, migrations |
| [Defense Guide](docs/6-defense-guide.md) | Demo plan and likely questions |

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Start the app for development |
| `npm run build` / `npm start` | Build and run the production version |
| `npm run lint` | Check the code for mistakes |
| `npm run db:deploy` | Apply database migrations |
| `npm run db:studio` | Browse the database in the browser |
