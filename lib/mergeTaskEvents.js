import { prisma } from "@/lib/db";

const MIN = 60 * 1000;

// "  Midterm   Review " -> "midterm review"
const norm = (s) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");

// A task made in Google Calendar shows up twice: a Calendar event (with the real time) and a
// Google Task (date only). This pairs them, copies the event's time onto the task and hides the event.
// sinceMs = how far back to look at imported rows, toleranceMs = how close in time the two imports must be
export async function mergeTaskEvents(userId, { sinceMs = 60 * MIN, toleranceMs = 10 * MIN } = {}) {
  const since = new Date(Date.now() - sinceMs);

  const [tasks, events] = await Promise.all([
    prisma.task.findMany({
      where: { userId, source: "GTASKS", linkedGoogleEventId: null, createdAt: { gte: since } },
      select: { id: true, title: true, createdAt: true },
    }),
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

    // closest event with the same title that was imported at about the same time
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

    await prisma.$transaction([
      // the task takes the event's real time and remembers which event it came from
      prisma.task.update({
        where: { id: task.id },
        data: { linkedGoogleEventId: best.googleEventId, dueAt: best.startAt },
      }),
      // the event stays in the db (so sync doesn't re-import it) but is hidden
      prisma.event.update({
        where: { id: best.id },
        data: { mergedIntoTaskId: task.id, deletedAt: new Date() },
      }),
    ]);
    merged++;
  }
  return merged;
}