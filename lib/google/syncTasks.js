// ============================================================================
// lib/google/syncTasks.js  (server only)
// PULL: copies the user's Google Tasks (from ALL their task lists) into our
// `tasks` table. Called by POST /api/calendar/sync, at the same time as the
// calendar sync.
//
// Google Tasks has no sync token, so we use `updatedMin` instead: "give me only
// tasks changed since the last time we synced this list". The last sync time
// for each list is kept in `sync_states` with calendarId = "tasks:<listId>".
// ============================================================================
import { prisma } from "@/lib/db";
import { DAY_MS } from "@/lib/constants";
import { deleteResources } from "@/lib/resources";
import { getGoogleAuth, getTasksClient } from "@/lib/google/client";
import { dateKey, getUserTimezone } from "@/lib/google/dates";

const BATCH = 5; // how many tasks we save to the database at the same time

// Returns { connected, changed, needsReconnect }.
//   connected: false      -> the user never linked Google
//   needsReconnect: true  -> linked, but before we asked for the Tasks permission
export async function syncUserTasks(userId) {
  const g = await getGoogleAuth(userId);
  if (!g) return { connected: false, changed: 0, needsReconnect: false };

  const tasks = await getTasksClient(userId);
  if (!tasks) return { connected: true, changed: 0, needsReconnect: true };

  const tz = await getUserTimezone(userId);
  const startedAt = new Date();
  let changed = 0;

  const { data: lists } = await tasks.tasklists.list({ maxResults: 100 });
  for (const list of lists.items ?? []) {
    const stateKey = { userId_calendarId: { userId, calendarId: `tasks:${list.id}` } };
    const state = await prisma.syncState.findUnique({ where: stateKey });
    const ctx = { tz, firstSync: !state?.lastSyncedAt };

    let pageToken;
    do {
      const { data } = await tasks.tasks.list({
        tasklist: list.id,
        showCompleted: true,
        showHidden: true, // tasks completed in other Google apps are marked "hidden"
        showDeleted: true, // so we hear about deletions too
        maxResults: 100,
        pageToken,
        updatedMin: state?.lastSyncedAt ? state.lastSyncedAt.toISOString() : undefined,
      });

      const items = data.items ?? [];
      for (let i = 0; i < items.length; i += BATCH) {
        const results = await Promise.all(
          items.slice(i, i + BATCH).map((t) => applyTask(userId, list.id, t, ctx))
        );
        changed += results.filter(Boolean).length;
      }
      pageToken = data.nextPageToken;
    } while (pageToken);

    // We use the time the sync STARTED, so a task edited during the sync is
    // picked up again next time instead of being missed.
    await prisma.syncState.upsert({
      where: stateKey,
      update: { lastSyncedAt: startedAt, status: "IDLE", lastError: null },
      create: { userId, calendarId: `tasks:${list.id}`, lastSyncedAt: startedAt, status: "IDLE" },
    });
  }

  return { connected: true, changed, needsReconnect: false };
}

// Saves one Google task into our table. Returns true if something changed.
async function applyTask(userId, listId, t, { tz, firstSync }) {
  const key = { userId, googleTaskListId: listId, googleTaskId: t.id };

  // Deleted in Google -> delete here too (with its attached files).
  if (t.deleted) {
    const found = await prisma.task.findUnique({
      where: { userId_googleTaskListId_googleTaskId: key },
      select: { id: true },
    });
    if (!found) return false;
    await deleteResources({ taskId: found.id, userId });
    await prisma.task.deleteMany({ where: { id: found.id, userId } });
    return true;
  }

  const done = t.status === "completed";

  // First sync: skip tasks that were finished more than 30 days ago, so a new
  // user isn't flooded with years of old completed tasks.
  if (firstSync && done && t.completed && Date.now() - new Date(t.completed).getTime() > 30 * DAY_MS) {
    return false;
  }

  const existing = await prisma.task.findUnique({
    where: { userId_googleTaskListId_googleTaskId: key },
    select: { dueAt: true, linkedGoogleEventId: true },
  });

  // Google only gives a date ("2026-11-20T00:00:00.000Z"), never a time.
  let dueAt = t.due ? new Date(t.due) : null;
  if (existing?.linkedGoogleEventId) {
    // Merged with a Calendar event: the event decides the time (see mergeTaskEvents.js).
    dueAt = existing.dueAt;
  } else if (dueAt && existing?.dueAt && dateKey(existing.dueAt, tz) === t.due.slice(0, 10)) {
    // Same day as what we already have: keep our time (e.g. 3:00 PM) instead of midnight.
    dueAt = existing.dueAt;
  }

  const fields = {
    title: (t.title || "(No title)").slice(0, 191), // title column is VARCHAR(191)
    notes: t.notes ?? null,
    dueAt,
    status: done ? "DONE" : "TODO",
    completedAt: done && t.completed ? new Date(t.completed) : null,
  };

  await prisma.task.upsert({
    where: { userId_googleTaskListId_googleTaskId: key },
    update: fields, // priority isn't in `fields`, so the priority you set here is kept
    create: { ...fields, ...key, source: "GTASKS", priority: "MED" },
  });
  return true;
}
