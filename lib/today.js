// ============================================================================
// lib/today.js
// The maths behind the Today page (app/(app)/today/page.js).
//
// The page loads tasks, events and study sessions with Prisma, then calls
// buildToday(), which sorts everything into:
//   overdue   -> open tasks due on an earlier day
//   today     -> tasks and events today
//   upcoming  -> the next 7 days, one group per day
//   exams     -> the exam countdown
//   warnings  -> "Heavy workload ahead" messages
//
// Nothing here touches the database, so it is easy to read and to test.
// Every "day" is a "YYYY-MM-DD" key in the user's timezone (see lib/dayKeys.js).
// ============================================================================
import { DAY_MS, MINUTE_MS } from "@/lib/constants";
import {
  addDaysKey,
  daysBetween,
  formatKey,
  makeDayKey,
  resolveTimezone,
} from "@/lib/dayKeys";

// What counts as a heavy workload. Change these numbers to tune the warning.
export const WORKLOAD = {
  heavyDay: 4, // open deadlines on a single day
  heavyWeek: 10, // open deadlines over the next 7 days
};

// A finished event stays in the Today list this long, then folds into "N finished events".
export const FINISHED_GRACE_MIN = 60;

export const WINDOW_DAYS = 7; // "Coming up" looks this many days past today
export const EXAM_LOOKAHEAD_DAYS = 60; // exams further away than this are not listed
const MAX_EXAMS = 6;

// Which dates the page should load from the database.
// Padded by 2 days on each side so every timezone is covered; buildToday()
// then puts each row on the right day.
export function queryWindow(now = new Date()) {
  const t = now.getTime();
  return {
    from: new Date(t - 2 * DAY_MS),
    to: new Date(t + (WINDOW_DAYS + 2) * DAY_MS),
    examTo: new Date(t + EXAM_LOOKAHEAD_DAYS * DAY_MS),
    studySince: new Date(t - 9 * DAY_MS),
  };
}

const deadlines = (n) => `${n} ${n === 1 ? "deadline" : "deadlines"}`;

// Sort order inside a day: all-day events first, then by start time.
// (`at` is an ISO string, and ISO strings sort in time order.)
const byTime = (a, b) =>
  Number(Boolean(b.allDay)) - Number(Boolean(a.allDay)) || a.at.localeCompare(b.at);

// Inputs (all straight from Prisma):
//   tasks      = open tasks due before the window ends, plus done tasks inside it
//                (so a task you just ticked stays on the page and can be un-ticked)
//   events     = events starting inside the window
//   examTasks / examEvents = upcoming exams (they can be weeks away, so they are a separate query)
//   sessions   = [{ startedAt, durationMin, subjectId, task: { subjectId } }]
//   tz         = the user's saved timezone
export function buildToday({ tasks, events, examTasks, examEvents, sessions, tz: rawTz, now = new Date() }) {
  const tz = resolveTimezone(rawTz);
  const keyOf = makeDayKey(tz);
  const todayKey = keyOf(now);
  const lastKey = addDaysKey(todayKey, WINDOW_DAYS);
  const nowMs = now.getTime();

  // ---- turn database rows into plain items the page can draw ----
  const taskItem = (t) => {
    const done = t.status === "DONE";
    return {
      id: `task-${t.id}`, // unique across tasks AND events (used as React key)
      refId: t.id, // the real database id
      kind: "task",
      title: t.title,
      subject: t.subject?.name ?? "",
      subjectId: t.subjectId ?? null,
      at: t.dueAt.toISOString(),
      dayKey: keyOf(t.dueAt),
      priority: t.priority,
      done,
      pastDue: !done && t.dueAt.getTime() < nowMs,
      isExam: Boolean(t.isExam),
      linked: Boolean(t.googleTaskId),
    };
  };

  const eventItem = (e) => ({
    id: `event-${e.id}`,
    refId: e.id,
    kind: "event",
    title: e.title,
    subject: e.subject?.name ?? "",
    subjectId: e.subjectId ?? null,
    at: e.startAt.toISOString(),
    endAt: e.endAt.toISOString(),
    dayKey: keyOf(e.startAt),
    allDay: Boolean(e.allDay),
    over: !e.allDay && e.endAt.getTime() < nowMs,
    isExam: Boolean(e.isExam),
    linked: Boolean(e.googleEventId),
  });

  // ---- sort everything into overdue / today / the next 7 days ----
  const overdue = [];
  const today = [];
  const days = new Map(); // dayKey -> items on that day

  const place = (it) => {
    if (it.dayKey === todayKey) {
      today.push(it);
    } else if (it.dayKey > todayKey && it.dayKey <= lastKey) {
      if (!days.has(it.dayKey)) days.set(it.dayKey, []);
      days.get(it.dayKey).push(it);
    }
  };

  for (const t of tasks) {
    const it = taskItem(t);
    if (it.dayKey < todayKey) {
      // "Overdue" means due on an EARLIER day. A task due earlier TODAY stays
      // under Today, marked "Past due".
      if (!it.done) overdue.push({ ...it, daysLate: daysBetween(it.dayKey, todayKey) });
    } else {
      place(it);
    }
  }
  for (const e of events) place(eventItem(e));

  overdue.sort((a, b) => a.at.localeCompare(b.at)); // oldest first
  today.sort(byTime);

  // Timed events that ended more than FINISHED_GRACE_MIN ago fold away.
  const graceMs = FINISHED_GRACE_MIN * MINUTE_MS;
  const isCollapsed = (it) =>
    it.kind === "event" && !it.allDay && new Date(it.endAt).getTime() + graceMs < nowMs;
  const finishedEvents = today.filter(isCollapsed);
  const visibleToday = today.filter((it) => !isCollapsed(it));

  // ---- study time: today's total, and minutes per subject over the last 7 days ----
  const sinceKey = addDaysKey(todayKey, -6);
  const studiedBySubject = new Map(); // subjectId -> minutes
  let studyMinutes = 0;
  let studyCount = 0;
  for (const s of sessions) {
    if (!(s.durationMin > 0)) continue;
    const k = keyOf(s.startedAt);
    if (k === todayKey) {
      studyMinutes += s.durationMin;
      studyCount++;
    }
    if (k < sinceKey || k > todayKey) continue;
    const sid = s.subjectId ?? s.task?.subjectId ?? null; // fall back to the task's subject
    if (sid) studiedBySubject.set(sid, (studiedBySubject.get(sid) || 0) + s.durationMin);
  }

  // ---- exam countdown: soonest first, with study time for that subject ----
  const exams = [...examTasks.map(taskItem), ...examEvents.map(eventItem)]
    .filter((it) => it.dayKey >= todayKey)
    .map((it) => ({
      ...it,
      daysAway: daysBetween(todayKey, it.dayKey),
      // null = the exam has no subject, so there is nothing to measure
      studiedMin: it.subjectId ? studiedBySubject.get(it.subjectId) || 0 : null,
    }))
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, MAX_EXAMS);

  // ---- workload: count open (not done) task deadlines per day ----
  const openTasks = (list) => list.filter((x) => x.kind === "task" && !x.done).length;

  let weekCount = 0;
  const heavyDays = [];
  // i = 0 is today ... i = 7 is the same weekday next week
  for (let i = 0; i <= WINDOW_DAYS; i++) {
    const key = addDaysKey(todayKey, i);
    const n = openTasks(i === 0 ? today : days.get(key) || []);
    if (i < 7) weekCount += n; // "next 7 days" = today + 6
    if (n >= WORKLOAD.heavyDay) {
      let when;
      if (i === 0) when = "today";
      else if (i === 1) when = "tomorrow";
      else if (i === 7) when = `next ${formatKey(key, { weekday: "long" })}`;
      else when = `on ${formatKey(key, { weekday: "long" })}`;
      heavyDays.push(`${deadlines(n)} ${when}`);
    }
  }
  const warnings = [];
  if (weekCount >= WORKLOAD.heavyWeek) warnings.push(`${deadlines(weekCount)} in the next 7 days`);
  warnings.push(...heavyDays);

  // ---- coming up: one group per day, in date order ----
  const upcoming = [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, items]) => {
      const openCount = openTasks(items);
      return {
        key,
        label: daysBetween(todayKey, key) === 1 ? "Tomorrow" : formatKey(key, { weekday: "long" }),
        date: formatKey(key, { month: "short", day: "numeric" }),
        openCount,
        heavy: openCount >= WORKLOAD.heavyDay,
        items: items.sort(byTime),
      };
    });

  return {
    tz,
    todayKey,
    dateLabel: formatKey(todayKey, { weekday: "long", month: "long", day: "numeric" }),
    overdue,
    today: visibleToday,
    finishedEvents,
    studyMinutes,
    studyCount,
    exams,
    upcoming,
    warnings,
  };
}
