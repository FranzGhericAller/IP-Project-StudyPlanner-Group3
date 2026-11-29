// ============================================================================
// lib/google/dates.js
// Google Tasks only stores a DATE for `due` (no time of day). It wants it as
// "2026-11-20T00:00:00.000Z". We work out the date in the user's timezone
// first, so a task due Friday 7 AM in Manila is sent as Friday (not Thursday,
// which it would be in UTC).
// ============================================================================
import { prisma } from "@/lib/db";
import { dayKeyIn, resolveTimezone } from "@/lib/dayKeys";

// The user's saved timezone (users.timezone), or the default if it's missing.
export async function getUserTimezone(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  return resolveTimezone(user?.timezone);
}

// "2026-11-20" for a Date, as seen in the user's timezone.
export const dateKey = (date, tz) => dayKeyIn(date, tz);

// The value Google Tasks expects for `due`.
export function toGoogleDue(date, tz) {
  return `${dateKey(date, tz)}T00:00:00.000Z`;
}
