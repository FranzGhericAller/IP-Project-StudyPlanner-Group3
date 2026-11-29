// ============================================================================
// lib/google/pushTasks.js  (server only)
// PUSH: when a task is added, edited, ticked or deleted IN THE APP, make the
// same change in the user's Google Tasks.
//
// Like pushEvents.js, these functions NEVER throw: a Google problem must not
// stop the task from being saved in our database.
// ============================================================================
import { prisma } from "@/lib/db";
import { getTasksClient } from "@/lib/google/client";
import { getUserTimezone, toGoogleDue } from "@/lib/google/dates";

// Loads a task that is already linked to Google Tasks, plus a Tasks client.
// Returns null if the task isn't linked or the user isn't connected.
async function loadLinked(userId, taskId) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, userId, googleTaskId: { not: null } },
  });
  if (!task) return null;
  const client = await getTasksClient(userId);
  return client ? { task, client } : null;
}

// New task made in the app -> also create it in Google Tasks, in the user's
// first list (normally called "My Tasks").
export async function pushTaskCreate(userId, taskId) {
  try {
    const client = await getTasksClient(userId);
    if (!client) return; // not connected: keep it in the app only

    const task = await prisma.task.findFirst({ where: { id: taskId, userId, googleTaskId: null } });
    if (!task) return;

    const { data: lists } = await client.tasklists.list({ maxResults: 1 });
    const list = lists.items?.[0];
    if (!list) return;

    const tz = await getUserTimezone(userId);
    const { data: created } = await client.tasks.insert({
      tasklist: list.id,
      requestBody: {
        title: task.title,
        notes: task.notes ?? undefined,
        due: task.dueAt ? toGoogleDue(task.dueAt, tz) : undefined,
      },
    });

    // Save Google's ids on our row: this is what "linked" means.
    await prisma.task.update({
      where: { id: task.id },
      data: { googleTaskListId: list.id, googleTaskId: created.id },
    });
  } catch (err) {
    console.error("Push task create failed:", err);
  }
}

// Title, notes or due date edited in the app.
export async function pushTaskUpdate(userId, taskId) {
  try {
    const found = await loadLinked(userId, taskId);
    if (!found) return;
    const { task, client } = found;

    const requestBody = { title: task.title, notes: task.notes ?? "" };

    // A task that came from Google Calendar keeps its time in Calendar's own
    // field. The Tasks API can't change that, so for those we don't send a date.
    if (!task.linkedGoogleEventId) {
      const tz = await getUserTimezone(userId);
      requestBody.due = task.dueAt ? toGoogleDue(task.dueAt, tz) : null; // null clears the date
    }

    await client.tasks.patch({ tasklist: task.googleTaskListId, task: task.googleTaskId, requestBody });
  } catch (err) {
    console.error("Push task update failed:", err);
  }
}

// Ticked done / un-ticked in the app.
export async function pushTaskStatus(userId, taskId) {
  try {
    const found = await loadLinked(userId, taskId);
    if (!found) return;
    const { task, client } = found;
    await client.tasks.patch({
      tasklist: task.googleTaskListId,
      task: task.googleTaskId,
      requestBody:
        task.status === "DONE"
          ? { status: "completed" }
          : { status: "needsAction", completed: null }, // null = remove the "completed" date
    });
  } catch (err) {
    console.error("Push task status failed:", err);
  }
}

// Deleted in the app. Call this BEFORE deleting our row, because we need its Google ids.
export async function pushTaskDelete(userId, taskId) {
  try {
    const found = await loadLinked(userId, taskId);
    if (!found) return;
    await found.client.tasks.delete({
      tasklist: found.task.googleTaskListId,
      task: found.task.googleTaskId,
    });
  } catch (err) {
    // 404 / 410 = it's already gone in Google, which is what we wanted anyway.
    if (err?.code !== 404 && err?.code !== 410) console.error("Push task delete failed:", err);
  }
}
