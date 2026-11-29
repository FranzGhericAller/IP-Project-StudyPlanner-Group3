// ============================================================================
// lib/dayKeys.js
// "What day is it?" depends on WHERE you are. 11 PM on Monday in Manila is
// still Monday afternoon in London. The server may run in any timezone, so we
// never ask the server's clock. Instead we turn every date into a "day key"
// string in the USER's saved timezone:
//
//     dayKeyIn(new Date("2026-11-20T18:30:00Z"), "Asia/Manila")  ->  "2026-11-21"
//
// "YYYY-MM-DD" strings are easy to compare ("2026-11-21" > "2026-11-20") and to
// use as Map keys. Used by lib/today.js, lib/progress.js and lib/google/dates.js.
// ============================================================================
import { DAY_MS, DEFAULT_TIMEZONE } from "@/lib/constants";

// Returns tz if the computer knows it, otherwise the default (Asia/Manila).
export function resolveTimezone(tz) {
  if (!tz) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz }); // throws for an unknown timezone
    return tz;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

// Makes a function Date -> "YYYY-MM-DD" for one timezone.
// ("en-CA" is used only because Canada writes dates as YYYY-MM-DD.)
// Building the formatter once and reusing it is much faster than in a loop.
export function makeDayKey(tz) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: resolveTimezone(tz) });
  return (date) => fmt.format(date);
}

// One-off version of makeDayKey.
export function dayKeyIn(date, tz) {
  return makeDayKey(tz)(date);
}

// "2026-11-20" -> a Date at midnight UTC that day. Only for day maths and
// labels; it is NOT the real moment the day starts for the user.
export const keyToDate = (key) => new Date(`${key}T00:00:00Z`);

// "2026-11-30" + 1 -> "2026-12-01"
export function addDaysKey(key, n) {
  const d = keyToDate(key);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Whole days from one key to another. ("2026-11-20", "2026-11-23") -> 3
export const daysBetween = (fromKey, toKey) =>
  Math.round((keyToDate(toKey) - keyToDate(fromKey)) / DAY_MS);

// A day key as text, e.g. formatKey("2026-11-20", { weekday: "long" }) -> "Friday"
export const formatKey = (key, options) =>
  keyToDate(key).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
