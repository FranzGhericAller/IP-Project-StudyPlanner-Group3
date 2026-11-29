// ============================================================================
// lib/google/client.js  (server only)
//
// THE GOOGLE FOLDER (lib/google/) is the part of the app that talks to a
// third-party API: Google's. Files in it:
//   client.js          -> builds a logged-in Google API client for a user (this file)
//   dates.js           -> date conversion for Google Tasks (it only keeps dates, no times)
//   syncCalendar.js    -> PULL: Google Calendar events  -> our `events` table
//   pushEvents.js      -> PUSH: our events              -> Google Calendar
//   syncTasks.js       -> PULL: Google Tasks            -> our `tasks` table
//   pushTasks.js       -> PUSH: our tasks               -> Google Tasks
//   mergeTaskEvents.js -> joins duplicates that Google sends twice
//
// How it works: when a user signs in with Google, Auth.js saves an
// access_token (works ~1 hour) and a refresh_token (works until revoked) in the
// `accounts` table. We hand both to the official `googleapis` package, which
// adds them to every request and gets a new access_token by itself when the
// old one expires.
// ============================================================================
import { google } from "googleapis";
import { prisma } from "@/lib/db";

// Returns { auth, account } for this user, or null if they never connected Google.
export async function getGoogleAuth(userId) {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "google" },
  });
  // Without a refresh_token we can't keep the connection alive, so treat it as "not connected".
  if (!account?.refresh_token) return null;

  // Our app's own Google credentials (from Google Cloud Console, saved in .env).
  const oauth = new google.auth.OAuth2(process.env.AUTH_GOOGLE_ID, process.env.AUTH_GOOGLE_SECRET);
  oauth.setCredentials({
    access_token: account.access_token,
    refresh_token: account.refresh_token,
    expiry_date: account.expires_at ? account.expires_at * 1000 : undefined, // seconds -> ms
  });

  // When googleapis refreshes an expired access_token, save the new one so the
  // next request doesn't have to refresh again.
  oauth.on("tokens", async (t) => {
    if (!t.access_token) return;
    await prisma.account.update({
      where: { id: account.id },
      data: {
        access_token: t.access_token,
        expires_at: t.expiry_date ? Math.floor(t.expiry_date / 1000) : undefined, // ms -> seconds
      },
    });
  });

  return { auth: oauth, account };
}

// Google Calendar API v3 client, or null if not connected.
export async function getCalendarClient(userId) {
  const g = await getGoogleAuth(userId);
  return g ? google.calendar({ version: "v3", auth: g.auth }) : null;
}

// Google Tasks API v1 client. Returns null if not connected, OR if the user
// signed in before we started asking for the Tasks permission (they need to
// click "Reconnect Google" once).
export async function getTasksClient(userId) {
  const g = await getGoogleAuth(userId);
  if (!g || !g.account.scope?.includes("auth/tasks")) return null;
  return google.tasks({ version: "v1", auth: g.auth });
}
