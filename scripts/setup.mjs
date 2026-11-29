// ============================================================================
// scripts/setup.mjs
// Gets the project ready to run, so nobody has to do it by hand.
//
//   npm run setup   -> first time on a computer (safe to run again any time)
//   npm run dev     -> runs this script with --check first (see "predev" in package.json)
//
// What `npm run setup` does:
//   1. checks the Node.js version
//   2. creates .env from .env.example if it doesn't exist yet, with the XAMPP
//      database address and a freshly generated AUTH_SECRET
//      (an existing .env is kept; only an empty AUTH_SECRET is filled in)
//   3. checks that MySQL is running and the user/password in .env work
//   4. runs `prisma migrate deploy`, which creates the `studyplanner` database
//      if it's missing and creates or updates all the tables
//
// What `--check` does (before every `npm run dev`): steps 3 and 4 only, quietly.
// So when a teammate pulls new code with a new migration, the tables are
// updated automatically and the app doesn't crash with "column does not exist".
//
// It only uses packages the project already has (dotenv, mariadb, prisma).
// ============================================================================
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import dotenv from "dotenv";
import mariadb from "mariadb";

const CHECK_ONLY = process.argv.includes("--check");
const ENV_FILE = ".env";
const EXAMPLE_FILE = ".env.example";
// XAMPP's default: user "root", no password, MySQL on port 3306.
const XAMPP_URL = "mysql://root:@localhost:3306/studyplanner";

const say = (msg) => console.log(msg);
const fail = (msg) => {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1); // a non-zero exit also stops `npm run dev` from starting
};

// ---- 1. Node.js version ----------------------------------------------------
// Prisma 7 needs Node 20.19 or newer.
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 20 || (major === 20 && minor < 19)) {
  fail(`Node.js ${process.versions.node} is too old. Install Node.js 22 or 24 LTS from https://nodejs.org`);
}

// ---- 2. the .env file --------------------------------------------------------
// Replaces the value on a line like `NAME=...` and returns the new text.
function setLine(text, name, value) {
  const line = `${name}="${value}"`;
  const pattern = new RegExp(`^${name}=.*$`, "m");
  return pattern.test(text) ? text.replace(pattern, line) : `${text.trimEnd()}\n${line}\n`;
}

const newSecret = () => randomBytes(32).toString("base64"); // signs the login cookie

if (!existsSync(ENV_FILE)) {
  if (CHECK_ONLY) fail("There is no .env file yet. Run:  npm run setup");
  let text = readFileSync(EXAMPLE_FILE, "utf8");
  text = setLine(text, "DATABASE_URL", XAMPP_URL);
  text = setLine(text, "AUTH_SECRET", newSecret());
  writeFileSync(ENV_FILE, text);
  say("✔ Created .env (XAMPP database address and a new AUTH_SECRET).");
  say("  Not using XAMPP's default root user with no password? Edit DATABASE_URL in .env.");
} else if (!CHECK_ONLY) {
  const current = dotenv.parse(readFileSync(ENV_FILE));
  if (!current.AUTH_SECRET) {
    writeFileSync(ENV_FILE, setLine(readFileSync(ENV_FILE, "utf8"), "AUTH_SECRET", newSecret()));
    say("✔ Added a new AUTH_SECRET to your .env.");
  } else {
    say("✔ .env already exists, kept as it is.");
  }
}

const env = dotenv.parse(readFileSync(ENV_FILE));
if (!env.DATABASE_URL) fail("DATABASE_URL is empty in .env. For XAMPP use: " + XAMPP_URL);

// ---- 3. is MySQL running, and do the user/password work? ---------------------
let url;
try {
  url = new URL(env.DATABASE_URL);
} catch {
  fail(`DATABASE_URL in .env is not a valid address. It should look like: ${XAMPP_URL}`);
}

try {
  // Connect WITHOUT choosing a database: it may not exist yet (step 4 creates it).
  const conn = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    connectTimeout: 5000,
  });
  await conn.end();
  if (!CHECK_ONLY) say("✔ MySQL is running.");
} catch (err) {
  if (err.code === "ECONNREFUSED" || err.code === "ER_GET_CONNECTION_TIMEOUT" || err.code === "ETIMEDOUT") {
    fail(
      `Can't reach MySQL at ${url.hostname}:${url.port || 3306}.\n` +
        "  Start it first: XAMPP Control Panel -> Start next to MySQL\n" +
        "  (macOS: brew services start mysql, Linux: sudo systemctl start mysql)"
    );
  }
  if (err.code === "ER_ACCESS_DENIED_ERROR") {
    fail("MySQL refused the user or password in DATABASE_URL (.env). Fix them and try again.");
  }
  fail(`Could not connect to MySQL: ${err.message}`);
}

// ---- 4. create / update the database and tables -------------------------------
// `prisma migrate deploy` runs every migration in prisma/migrations that this
// database doesn't have yet. It creates the database itself if it's missing.
// One fixed command string (no user input in it). shell: true is needed on Windows to find npx.
const result = spawnSync("npx prisma migrate deploy", { encoding: "utf8", shell: true });
const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;

if (result.status !== 0) {
  console.error(output);
  fail("Creating the tables failed (details above).");
}

if (/No pending migrations/i.test(output)) {
  if (!CHECK_ONLY) say("✔ Database is up to date.");
} else {
  say("✔ Database tables created / updated.");
}

if (!CHECK_ONLY) {
  say("\nAll set. Start the app with:  npm run dev");
  say("Then open http://localhost:3000 and register an account.\n");
}
