// ============================================================================
// lib/google/pushEvents.js  (server only)
// PUSH: when an event is added, edited or deleted IN THE APP, make the same
// change in the user's Google Calendar.
//
// These functions NEVER throw. If Google is down or the user isn't connected,
// the change is still saved in our database; only the Google copy is skipped
// (and the error is printed in the terminal).
// ============================================================================
import { prisma } from "@/lib/db";
import { getCalendarClient } from "@/lib/google/client";

const CALENDAR_ID = "primary";

// Our event row -> the shape Google Calendar expects.
function toGoogleEvent(ev) {
  return {
    summary: ev.title,
    description: ev.description ?? "",
    start: { dateTime: ev.startAt.toISOString() },
    end: { dateTime: ev.endAt.toISOString() },
  };
}

// New event made in the app -> also create it in Google Calendar.
// It keeps source "LOCAL" (it was made here) but now also has a googleEventId,
// which links the two copies.
export async function pushEventCreate(userId, eventId) {
  try {
    const calendar = await getCalendarClient(userId);
    if (!calendar) return; // not connected: keep it in the app only

    const ev = await prisma.event.findFirst({ where: { id: eventId, userId, googleEventId: null } });
    if (!ev) return;

    const { data } = await calendar.events.insert({
      calendarId: CALENDAR_ID,
      requestBody: toGoogleEvent(ev),
    });

    await prisma.event.update({
      where: { id: ev.id },
      data: { googleCalendarId: CALENDAR_ID, googleEventId: data.id, etag: data.etag ?? null },
    });
  } catch (err) {
    console.error("Push event create failed:", err);
  }
}

// Edited in the app (works for events made here AND events that came from Google).
export async function pushEventUpdate(userId, eventId) {
  try {
    const calendar = await getCalendarClient(userId);
    if (!calendar) return;

    const ev = await prisma.event.findFirst({
      where: { id: eventId, userId, googleEventId: { not: null } },
    });
    // All-day events are not sent back: our form only edits times, and sending a
    // time would turn Google's all-day event into a timed one.
    if (!ev || ev.allDay) return;

    // patch = change only the fields we send
    const { data } = await calendar.events.patch({
      calendarId: ev.googleCalendarId || CALENDAR_ID,
      eventId: ev.googleEventId,
      requestBody: toGoogleEvent(ev),
    });
    await prisma.event.update({ where: { id: ev.id }, data: { etag: data.etag ?? null } });
  } catch (err) {
    console.error("Push event update failed:", err);
  }
}

// Deleted in the app. Call this BEFORE removing our row, because we need its Google id.
export async function pushEventDelete(userId, eventId) {
  try {
    const calendar = await getCalendarClient(userId);
    if (!calendar) return;

    const ev = await prisma.event.findFirst({
      where: { id: eventId, userId, googleEventId: { not: null } },
    });
    if (!ev) return;

    await calendar.events.delete({
      calendarId: ev.googleCalendarId || CALENDAR_ID,
      eventId: ev.googleEventId,
    });
  } catch (err) {
    // 404 / 410 = it's already gone in Google, which is what we wanted anyway.
    if (err?.code !== 404 && err?.code !== 410) console.error("Push event delete failed:", err);
  }
}
