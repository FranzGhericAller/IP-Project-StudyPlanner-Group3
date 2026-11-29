# How to Run the Study Planner (any device)

The app runs on your own computer. It works on **Windows, macOS and Linux**.

**Short version** (once the tools below are installed):

```bash
git clone https://github.com/FranzGhericAller/IP-Project-StudyPlanner-Group3.git
cd IP-Project-StudyPlanner-Group3
npm install
npm run setup
npm run dev
```

Start MySQL first (XAMPP: click **Start** next to MySQL), then open http://localhost:3000.
Every time after that: start MySQL, then `npm run dev`.

---

## Step 1. Install the tools (once per computer)

| Tool | Version | Why we need it |
|------|---------|----------------|
| Node.js | 22 LTS or 24 LTS (at least 20.19) | Runs the app |
| Git | any | Downloads the code |
| MySQL or MariaDB | MySQL 8 or MariaDB 10.4+ | Stores the data |

### Windows

1. **Node.js**: download the LTS installer from https://nodejs.org, or run `winget install OpenJS.NodeJS.LTS`
2. **Git**: download from https://git-scm.com, or run `winget install Git.Git`
3. **MySQL**: install **XAMPP** (https://www.apachefriends.org). You only need its MySQL.

### macOS

Using Homebrew (https://brew.sh):

```bash
brew install node git mysql
```

(XAMPP for macOS works too.)

### Linux (Ubuntu / Debian)

```bash
sudo apt update
sudo apt install git mysql-server
```

The Node.js from `apt` is often too old. Install the LTS version from https://nodejs.org
or with nvm (https://github.com/nvm-sh/nvm): `nvm install --lts`

Check with `node -v`: it should print v20.19 or newer (v22 or v24 is best).

---

## Step 2. Start MySQL

| System | How |
|--------|-----|
| Windows / XAMPP | Open the **XAMPP Control Panel** and click **Start** next to **MySQL** |
| macOS | `brew services start mysql` |
| Linux | `sudo systemctl start mysql` |

MySQL must be running whenever you use the app.

---

## Step 3. Download the code and install the packages

```bash
git clone https://github.com/FranzGhericAller/IP-Project-StudyPlanner-Group3.git
cd IP-Project-StudyPlanner-Group3
npm install
```

---

## Step 4. Set up the project

```bash
npm run setup
```

This does everything for you (the code is in `scripts/setup.mjs`):

- creates your `.env` file with the XAMPP database address and a new login secret
- checks that MySQL is running
- creates the `studyplanner` database and all its tables

When it finishes it says **All set**. It is safe to run again at any time; it never
overwrites your `.env`.

**Not using XAMPP's default (user `root`, no password)?** Open `.env`, change `DATABASE_URL`,
and run `npm run setup` again. The format is `mysql://USER:PASSWORD@HOST:PORT/DATABASE`:

| Your setup | DATABASE_URL |
|------------|--------------|
| XAMPP (default, filled in for you) | `mysql://root:@localhost:3306/studyplanner` |
| MySQL with a root password | `mysql://root:YOURPASSWORD@localhost:3306/studyplanner` |
| Linux (see below) | `mysql://planner:planner123@localhost:3306/studyplanner` |

If the password has special characters, replace them (for example `@` becomes `%40`).

> **Linux note:** on Ubuntu, MySQL's root user can only log in with `sudo`, so create a user for the app:
> ```bash
> sudo mysql -e "CREATE USER 'planner'@'localhost' IDENTIFIED BY 'planner123'; GRANT ALL ON studyplanner.* TO 'planner'@'localhost';"
> ```

---

## Step 5. Start the app

```bash
npm run dev
```

Open **http://localhost:3000**, click **Register**, and create an account.
To stop the app, press **Ctrl + C** in the terminal.

`npm run dev` first checks the database and adds any new tables or columns that teammates
added (new migrations), so pulling new code never breaks your database.

To confirm the API can reach the database, open http://localhost:3000/api/health. You should see
`{ "ok": true, "database": "connected", ... }`.

---

## Every time after the first setup

1. Start MySQL.
2. In the project folder: `npm run dev`
3. Open http://localhost:3000

After `git pull`, run `npm install` once before `npm run dev` (in case teammates added packages).

---

## Optional: Google sign-in and sync

Without this, the app works fully with email + password; only the Google buttons won't work.
One teammate does steps 1 to 5 once and shares the two keys privately (never on GitHub).

1. Open https://console.cloud.google.com, sign in, and create a project (for example "Study Planner").
2. **APIs & Services → Library**: enable **Google Calendar API** and **Google Tasks API**.
3. **APIs & Services → OAuth consent screen** (also called "Google Auth Platform"):
   - User type: **External**. Fill in the app name and your email.
   - Scopes: add `.../auth/calendar.events` and `.../auth/tasks`.
   - **Test users**: add the Google account of every teammate who will sign in.
     While the app is in "Testing" mode, only these accounts can connect.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
5. Copy the **Client ID** and **Client secret**.
6. Put them in your `.env`:
   ```
   AUTH_GOOGLE_ID="the client id"
   AUTH_GOOGLE_SECRET="the client secret"
   ```
7. Restart `npm run dev`. Use **Continue with Google** on the login page, or log in with email
   and click **Connect Google** at the bottom of the dashboard.

If you use another port (for example 3001), add that redirect URI in step 4 too.

---

## Useful commands

| Command | What it does |
|---------|--------------|
| `npm run setup` | Creates `.env`, checks MySQL, creates or updates the database |
| `npm run dev` | Starts the app in development mode (updates the database first) |
| `npm run build` then `npm start` | Builds and runs the faster production version |
| `npm run lint` | Checks the code for mistakes |
| `npm run db:studio` | Opens a simple website to view and edit the tables |

---

## Problems and fixes

| Problem | Fix |
|---------|-----|
| `Can't reach MySQL at localhost:3306` | MySQL isn't running. Start it (Step 2) and try again. |
| `MySQL refused the user or password` | Fix the user/password in `DATABASE_URL` in `.env` (see Step 4). |
| `There is no .env file yet` | Run `npm run setup`. |
| `/api/health` shows `"database": "not reachable"` | MySQL stopped, or `DATABASE_URL` in `.env` is wrong. |
| `Node.js ... is too old` | Install Node.js 22 or 24 LTS. |
| `Cannot find module '@/lib/generated/prisma/client'` | Run `npm install` (it runs `prisma generate`). |
| Google button shows "Sign-in is not set up correctly" | `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` are empty or wrong. See "Optional: Google sign-in and sync". |
| Google says "Access blocked" or "app has not completed verification" | Add that Google account as a **Test user** on the OAuth consent screen. |
| Google says `redirect_uri_mismatch` | Add `http://localhost:3000/api/auth/callback/google` to the OAuth client's redirect URIs. |
| `Port 3000 is in use` | Run `npm run dev -- --port 3001` and open http://localhost:3001. |
| Windows Security blocks the dev server, or it is very slow | Run `npx next dev --webpack` instead of `npm run dev`. |
| Terminal shows `[auth][error] CredentialsSignin` | This is normal. It only means someone typed a wrong password. |
| You changed `.env` but nothing changed | Stop the app (Ctrl + C) and run `npm run dev` again. |
