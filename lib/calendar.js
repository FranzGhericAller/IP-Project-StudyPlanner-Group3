// ============================================================================
// lib/calendar.js  (browser)
// Date helpers for the dashboard calendar (components/dashboard/Calendar.js).
// No date library needed. These use the BROWSER's timezone, which is right
// here because the calendar is only ever drawn in the browser.
// ============================================================================

// Rows in the weekly hour grid: 6 AM to 10 PM (17 rows).
export const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

// Something at 3 AM goes in the first row, something at 11 PM in the last row.
export function clampHour(h) {
  return Math.min(Math.max(h, HOURS[0]), HOURS[HOURS.length - 1]);
}

// 13 -> "1 PM", 0 -> "12 AM"
export function hourLabel(h) {
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12} ${suffix}`;
}

// A copy of `date`, n days later (n can be negative).
export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// The Monday of that week, at midnight. Our weeks start on Monday.
export function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // getDay(): Sun=0..Sat=6  ->  Mon=0..Sun=6
  d.setDate(d.getDate() - offset);
  return d;
}

export function sameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// "2026-11-25" for a local date. Used to group items by day and as React keys.
export function dayKey(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// The 7 days (Monday to Sunday) of the week that contains `date`.
export function weekDaysFrom(date) {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

// Every week shown on a month page. Each week is an array of 7 dates, so the
// first and last rows also show a few days of the months before and after.
export function monthWeeks(date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0); // day 0 of next month = last day
  const start = startOfWeek(first);
  const end = addDays(startOfWeek(last), 6);

  const weeks = [];
  for (let cur = start; cur <= end; cur = addDays(cur, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(cur, i)));
  }
  return weeks;
}

// items (each with a `date`) -> Map of dayKey -> items that day, sorted by time.
export function groupByDay(items) {
  const map = new Map();
  for (const item of items) {
    const key = dayKey(item.date);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  for (const list of map.values()) list.sort((a, b) => a.date - b.date);
  return map;
}
