// ============================================================================
// lib/google/mergeTaskEvents.js  (server only)
//
// The problem: a task created inside Google Calendar reaches us TWICE:
//   - as a Calendar event (it has the real time, e.g. 3:00 PM), and
//   - as a Google Task    (it only has the date).
// So it would show up twice in the planner.
//
// The fix: right after each sync, pair them up. A pair = a Google Task and a
// Calendar event with the same title that were imported within a few minutes
// of each other. The task takes the event's real time, and the event is hidden.
//
// Limitation: the pairing is by title and import time only, because Google
// doesn't tell us which event belongs to which task. Two unrelated items with
// exactly the same title, imported at the same moment, could be paired by mistake.
// ============================================================================
import { prisma } from "@/lib/db";
import { MINUTE_MS } from "@/lib/constants";

// "  Midterm   Review " -> "midterm review" (so small spacing/case differences still match)
const norm = (s) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");

// sinceMs     = only look at rows imported in this recent window
// toleranceMs = how close in time the two imports must be to count as a pair
// Returns how many pairs were merged.
export async function mergeTaskEvents(userId, { sinceMs = 60 * MINUTE_MS, toleranceMs = 10 * MINUTE_MS } = {}) {
  const since = new Date(Date.now() - sinceMs);

  const [tasks, events] = await Promise.all([
    // Google Tasks not merged yet
    prisma.task.findMany({
      where: { userId, source: "GTASKS", linkedGoogleEventId: null, createdAt: { gte: since } },
      select: { id: true, title: true, createdAt: true },
    }),
    // timed Google Calendar events not merged yet
    prisma.event.findMany({
      where: {
        userId,
        source: "GCAL",
        mergedIntoTaskId: null,
        deletedAt: null,
        allDay: false,
        googleEventId: { not: null },
        createdAt: { gte: since },
      },
      select: { id: true, title: true, createdAt: true, startAt: true, googleEventId: true },
    }),
  ]);
  if (tasks.length === 0 || events.length === 0) return 0;

  const used = new Set(); // an event can only be merged into one task
  let merged = 0;

  for (const task of tasks) {
    const title = norm(task.title);

    // Find the event with the same title whose import time is closest to this task's.
    let best = null;
    let bestGap = Infinity;
    for (const ev of events) {
      if (used.has(ev.id) || norm(ev.title) !== title) continue;
      const gap = Math.abs(ev.createdAt.getTime() - task.createdAt.getTime());
      if (gap <= toleranceMs && gap < bestGap) {
        best = ev;
        bestGap = gap;
      }
    }
    if (!best) continue;
    used.add(best.id);

    // $transaction = both updates succeed, or neither does.
    await prisma.$transaction([
      // The task takes the event's real time and remembers which event it came from.
      prisma.task.update({
        where: { id: task.id },
        data: { linkedGoogleEventId: best.googleEventId, dueAt: best.startAt },
      }),
      // The event stays in the database (so the next sync doesn't import it
      // again) but is hidden like a deleted event.
      prisma.event.update({
        where: { id: best.id },
        data: { mergedIntoTaskId: task.id, deletedAt: new Date() },
      }),
    ]);
    merged++;
  }
  return merged;
}
