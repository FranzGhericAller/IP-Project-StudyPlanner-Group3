// /api/calendar/sync
//   GET  -> is Google connected, when did we last sync, auto-sync settings
//   POST -> sync now: pull Google Calendar events AND Google Tasks into our database
//
// The sync bar at the bottom of the dashboard calls POST when you open the
// page and then every few minutes (Settings -> "Sync every").
import { prisma } from "@/lib/db";
import { syncUserCalendar } from "@/lib/google/syncCalendar";
import { syncUserTasks } from "@/lib/google/syncTasks";
import { mergeTaskEvents } from "@/lib/google/mergeTaskEvents";
import { getUserId, unauthorized, badRequest, serverError } from "@/lib/apiHelpers";

// Same default as users.autoSyncMinutes in prisma/schema.prisma
const DEFAULT_SYNC_MINUTES = 1;

export async function GET() {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  try {
    const [user, state, account] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { autoSync: true, autoSyncMinutes: true } }),
      prisma.syncState.findFirst({ where: { userId, calendarId: "primary" } }),
      prisma.account.findFirst({ where: { userId, provider: "google" }, select: { scope: true } }),
    ]);

    return Response.json({
      connected: !!account,
      // the Tasks permission was added later; older logins don't have it
      tasksConnected: !!account?.scope?.includes("auth/tasks"),
      lastSyncedAt: state?.lastSyncedAt ?? null,
      autoSync: user?.autoSync ?? true,
      autoSyncMinutes: user?.autoSyncMinutes ?? DEFAULT_SYNC_MINUTES,
    });
  } catch (e) {
    console.error("Load sync status failed:", e);
    return serverError();
  }
}

export async function POST() {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  try {
    let tasksFailed = false;

    // Events and tasks sync at the same time (Promise.all). If Tasks fails,
    // we catch it here so the calendar sync still counts.
    const [ev, tk] = await Promise.all([
      syncUserCalendar(userId),
      syncUserTasks(userId).catch((err) => {
        console.error("Task sync failed:", err);
        tasksFailed = true;
        return { changed: 0, needsReconnect: false };
      }),
    ]);

    if (!ev.connected) return badRequest("Sign in with Google to sync your calendar.");

    // A task made in Google Calendar arrives twice (as an event AND a task).
    // Pair them up now that both syncs are done (see lib/google/mergeTaskEvents.js).
    let merged = 0;
    try {
      merged = await mergeTaskEvents(userId);
    } catch (err) {
      console.error("Merge failed:", err);
    }

    return Response.json({
      ok: true,
      count: ev.changed + tk.changed + merged, // how many rows changed in total
      lastSyncedAt: ev.lastSyncedAt,
      needsReconnect: tk.needsReconnect,
      tasksFailed,
    });
  } catch {
    // The calendar sync already printed the details in the terminal.
    return serverError("Could not sync with Google.");
  }
}
