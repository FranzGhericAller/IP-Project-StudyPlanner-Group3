// ============================================================================
// lib/google/syncCalendar.js  (server only)
// PULL: copies events from the user's Google Calendar into our `events` table.
// Called by POST /api/calendar/sync (the sync bar and auto-sync).
//
// It uses Google's "sync token" feature so we don't download everything every time:
//   - First sync: download events from 30 days ago to 90 days ahead. Google
//     also gives back a nextSyncToken, which we save in `sync_states`.
//   - Every later sync: send that token, and Google returns ONLY what changed
//     since then (new, edited or deleted events), plus a new token.
// ============================================================================
import { prisma } from "@/lib/db";
import { DAY_MS } from "@/lib/constants";
import { getCalendarClient } from "@/lib/google/client";

const CALENDAR_ID = "primary"; // the user's main calendar
const BATCH = 5; // how many events we save to the database at the same time

// Returns { connected: false } if the user has no Google account linked,
// otherwise { connected: true, changed, lastSyncedAt }. Throws if Google fails.
export async function syncUserCalendar(userId) {
  const calendar = await getCalendarClient(userId);
  if (!calendar) return { connected: false };

  const stateKey = { userId_calendarId: { userId, calendarId: CALENDAR_ID } };
  const state = await prisma.syncState.findUnique({ where: stateKey });

  let result;
  try {
    try {
      result = await pull(calendar, userId, state?.syncToken ?? null);
    } catch (err) {
      // 410 Gone = Google says our saved token is too old. Start over with a full sync.
      if (err?.code === 410 && state?.syncToken) {
        result = await pull(calendar, userId, null);
      } else {
        throw err;
      }
    }
  } catch (err) {
    console.error("Calendar sync failed:", err);
    // Remember the error so it can be checked in the database later.
    const lastError = String(err?.message ?? err);
    await prisma.syncState.upsert({
      where: stateKey,
      update: { status: "ERROR", lastError },
      create: { userId, calendarId: CALENDAR_ID, status: "ERROR", lastError },
    });
    throw err;
  }

  const now = new Date();
  await prisma.syncState.upsert({
    where: stateKey,
    update: { syncToken: result.nextSyncToken, lastSyncedAt: now, status: "IDLE", lastError: null },
    create: { userId, calendarId: CALENDAR_ID, syncToken: result.nextSyncToken, lastSyncedAt: now, status: "IDLE" },
  });

  return { connected: true, changed: result.changed, lastSyncedAt: now };
}

// Downloads events page by page (Google sends at most 250 per page).
// syncToken = null -> full sync of the date window; otherwise only the changes.
async function pull(calendar, userId, syncToken) {
  let pageToken;
  let nextSyncToken = null;
  let changed = 0;

  do {
    // singleEvents: true turns a repeating event ("every Monday") into one row per Monday.
    const params = { calendarId: CALENDAR_ID, singleEvents: true, maxResults: 250, pageToken };
    if (syncToken) {
      params.syncToken = syncToken; // Google doesn't allow timeMin/timeMax together with a token
    } else {
      params.timeMin = new Date(Date.now() - 30 * DAY_MS).toISOString();
      params.timeMax = new Date(Date.now() + 90 * DAY_MS).toISOString();
      params.showDeleted = true;
    }

    const { data } = await calendar.events.list(params);

    // Save in small parallel batches: faster than one by one, gentler than all at once.
    const items = data.items ?? [];
    for (let i = 0; i < items.length; i += BATCH) {
      const results = await Promise.all(items.slice(i, i + BATCH).map((ev) => applyEvent(userId, ev)));
      changed += results.filter(Boolean).length;
    }

    pageToken = data.nextPageToken;
    nextSyncToken = data.nextSyncToken ?? nextSyncToken; // only the LAST page has it
  } while (pageToken);

  return { changed, nextSyncToken };
}

// Saves one Google event into our table. Returns true if something changed.
async function applyEvent(userId, ev) {
  // Each Google event is found by (userId, calendar id, Google's event id).
  const where = {
    userId_googleCalendarId_googleEventId: {
      userId,
      googleCalendarId: CALENDAR_ID,
      googleEventId: ev.id,
    },
  };
  const existing = await prisma.event.findUnique({
    where,
    select: { id: true, mergedIntoTaskId: true },
  });

  // Deleted in Google -> "soft delete" here: set deletedAt and keep the row,
  // so the same event is never imported again by accident.
  if (ev.status === "cancelled") {
    const res = await prisma.event.updateMany({
      where: { userId, googleCalendarId: CALENDAR_ID, googleEventId: ev.id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return res.count > 0;
  }

  // Timed events have start.dateTime; all-day events have start.date ("2026-11-20").
  const startRaw = ev.start?.dateTime || ev.start?.date;
  const endRaw = ev.end?.dateTime || ev.end?.date;
  if (!startRaw || !endRaw) return false;

  const fields = {
    title: (ev.summary || "(No title)").slice(0, 191), // title column is VARCHAR(191)
    description: ev.description ?? null,
    startAt: new Date(startRaw),
    endAt: new Date(endRaw),
    allDay: !!ev.start?.date,
    etag: ev.etag ?? null, // Google's version stamp for this event
    deletedAt: null, // an event that was deleted and then restored comes back
  };

  // This event was merged into a task (see mergeTaskEvents.js): keep it hidden,
  // but copy its new time onto the task so they stay in step.
  if (existing?.mergedIntoTaskId) {
    const { deletedAt, ...keepHidden } = fields; // leaving deletedAt alone keeps it hidden
    await prisma.event.update({ where: { id: existing.id }, data: keepHidden });
    await prisma.task.updateMany({
      where: { id: existing.mergedIntoTaskId, userId },
      data: { dueAt: fields.startAt },
    });
    return true;
  }

  // upsert = update the row if we have it, otherwise create it.
  await prisma.event.upsert({
    where,
    update: fields,
    create: { ...fields, userId, source: "GCAL", googleCalendarId: CALENDAR_ID, googleEventId: ev.id },
  });
  return true;
}
