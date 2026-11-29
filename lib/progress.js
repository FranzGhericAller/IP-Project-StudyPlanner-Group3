// ============================================================================
// lib/progress.js
// Study progress maths: weekly goal, streaks, and minutes per subject.
// Used by the Dashboard (small "Progress" box) and the Progress page.
//
// Pure functions: the pages load rows with Prisma and pass them in, nothing in
// here touches the database. Every "day" is a "YYYY-MM-DD" key in the user's
// timezone (see lib/dayKeys.js).
// ============================================================================
import { addDaysKey, formatKey, keyToDate, makeDayKey } from "@/lib/dayKeys";

// sessions = [{ startedAt: Date, durationMin: number }]
// Returns this week's total, today's total, the streaks, and minutes per day.
export function summarize({ sessions, tz, now = new Date(), goalMin }) {
  const keyOf = makeDayKey(tz);
  const todayKey = keyOf(now);

  // Weeks start on Monday, like the calendar. dow: Mon=0 ... Sun=6
  const dow = (keyToDate(todayKey).getUTCDay() + 6) % 7;
  const weekStartKey = addDaysKey(todayKey, -dow);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i));

  // Add up the minutes per day: "2026-11-20" -> 95
  const byDay = new Map();
  for (const s of sessions) {
    if (!(s.durationMin > 0)) continue;
    const k = keyOf(s.startedAt);
    byDay.set(k, (byDay.get(k) || 0) + s.durationMin);
  }

  const weekMinutes = weekDays.reduce((sum, k) => sum + (byDay.get(k) || 0), 0);
  const todayMinutes = byDay.get(todayKey) || 0;
  const studiedToday = todayMinutes > 0;

  // Current streak: count back day by day while there is study time.
  // Start from yesterday if you haven't studied yet today, so the streak
  // doesn't "break" in the morning before you had the chance to study.
  let cursor = studiedToday ? todayKey : addDaysKey(todayKey, -1);
  let currentStreak = 0;
  while ((byDay.get(cursor) || 0) > 0) {
    currentStreak++;
    cursor = addDaysKey(cursor, -1);
  }

  // Best streak: the longest run of back-to-back days, over all the data.
  let bestStreak = 0;
  let run = 0;
  let prev = null;
  for (const k of [...byDay.keys()].sort()) {
    run = prev && addDaysKey(prev, 1) === k ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    prev = k;
  }

  const percent = goalMin > 0 ? Math.round((weekMinutes / goalMin) * 100) : 0;

  return {
    keyOf,
    todayKey,
    weekStartKey,
    weekDays,
    byDay,
    weekMinutes,
    todayMinutes,
    goalMin,
    percent,
    currentStreak,
    bestStreak,
    studiedToday,
  };
}

// Everything the Progress page shows, as plain data (no Map, no Date) so it
// can be sent from the server to the browser.
//   sessions     = [{ startedAt, durationMin, subjectId }]
//   subjectNames = { subjectId: "Web Dev", ... }
//   doneTasks    = [{ subjectId, completedAt }]
export function buildProgress({ sessions, subjectNames, doneTasks, tz, now = new Date(), goalMin }) {
  const base = summarize({ sessions, tz, now, goalMin });
  const { keyOf, todayKey, weekDays, byDay } = base;

  const monthKey = todayKey.slice(0, 7); // "2026-11"
  const inWeek = new Set(weekDays);

  // One row per subject, with totals for this week / this month / all time.
  const rows = new Map(); // subject name -> row
  const row = (name) => {
    if (!rows.has(name)) {
      rows.set(name, {
        name,
        minutes: { week: 0, month: 0, all: 0 },
        tasks: { week: 0, month: 0, all: 0 },
      });
    }
    return rows.get(name);
  };
  const nameOf = (id) => (id && subjectNames[id]) || "No subject";

  let totalMinutes = 0;
  for (const s of sessions) {
    if (!(s.durationMin > 0)) continue;
    const k = keyOf(s.startedAt);
    const r = row(nameOf(s.subjectId));
    r.minutes.all += s.durationMin;
    if (k.startsWith(monthKey)) r.minutes.month += s.durationMin;
    if (inWeek.has(k)) r.minutes.week += s.durationMin;
    totalMinutes += s.durationMin;
  }

  for (const t of doneTasks) {
    const k = t.completedAt ? keyOf(t.completedAt) : null;
    const r = row(nameOf(t.subjectId));
    r.tasks.all++;
    if (k && k.startsWith(monthKey)) r.tasks.month++;
    if (k && inWeek.has(k)) r.tasks.week++;
  }

  return {
    goalMin,
    weekMinutes: base.weekMinutes,
    currentStreak: base.currentStreak,
    bestStreak: base.bestStreak,
    studiedToday: base.studiedToday,
    totalMinutes,
    weekLabel: `${formatKey(weekDays[0], { month: "short", day: "numeric" })} to ${formatKey(weekDays[6], {
      month: "short",
      day: "numeric",
    })}`,
    // the 7 bars of the "This week" chart
    days: weekDays.map((k) => ({
      key: k,
      label: formatKey(k, { weekday: "short" }),
      day: Number(k.slice(8)),
      minutes: byDay.get(k) || 0,
      isToday: k === todayKey,
      isFuture: k > todayKey,
    })),
    subjects: [...rows.values()],
  };
}
