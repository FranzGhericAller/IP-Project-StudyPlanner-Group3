// /api/tasks/:id   (one task)
//   GET    -> details for the side panel (with its attachments)
//   PATCH  -> tick done / not done
//   PUT    -> edit the task
//   DELETE -> delete the task (and its uploaded files)
//
// SECURITY: every query has `userId` in its "where". So even if someone guesses
// another user's task id, nothing is found. updateMany/deleteMany return a
// count; count === 0 means "not found, or not yours" -> 404.
// After each change we also update Google Tasks (only for tasks linked to it).
import { prisma } from "@/lib/db";
import { taskSchema, taskStatusSchema } from "@/lib/validators";
import { getSubjectId } from "@/lib/subjects";
import { deleteResources, resourceSelect } from "@/lib/resources";
import { pushTaskStatus, pushTaskUpdate, pushTaskDelete } from "@/lib/google/pushTasks";
import {
  getUserId,
  readJson,
  unauthorized,
  badRequest,
  notFound,
  validationError,
  serverError,
} from "@/lib/apiHelpers";

// GET /api/tasks/:id
export async function GET(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params; // the :id part of the URL

  try {
    const task = await prisma.task.findFirst({
      where: { id, userId },
      include: {
        subject: { select: { name: true } },
        resources: { select: resourceSelect, orderBy: { createdAt: "desc" } },
      },
    });
    if (!task) return notFound();
    return Response.json({ task });
  } catch (e) {
    console.error("Load task failed:", e);
    return serverError();
  }
}

// PATCH /api/tasks/:id   body: { status: "DONE" | "TODO" }
export async function PATCH(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const body = await readJson(request);
  if (!body) return badRequest();

  const parsed = taskStatusSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  const { status } = parsed.data;

  try {
    const result = await prisma.task.updateMany({
      where: { id, userId },
      // completedAt powers "tasks completed this week" on the Progress page
      data: { status, completedAt: status === "DONE" ? new Date() : null },
    });
    if (result.count === 0) return notFound();
    await pushTaskStatus(userId, id);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Update task status failed:", e);
    return serverError();
  }
}

// PUT /api/tasks/:id   body: the same fields as "Add task"
export async function PUT(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const body = await readJson(request);
  if (!body) return badRequest();

  const parsed = taskSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  const { title, subject, dueAt, priority, notes, isExam } = parsed.data;

  try {
    const subjectId = await getSubjectId(userId, subject);
    const result = await prisma.task.updateMany({
      where: { id, userId },
      data: {
        title,
        subjectId,
        notes: notes || null,
        priority,
        dueAt,
        ...(isExam !== undefined && { isExam }), // only change it if the form sent it
      },
    });
    if (result.count === 0) return notFound();
    await pushTaskUpdate(userId, id);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Edit task failed:", e);
    return serverError();
  }
}

// DELETE /api/tasks/:id
export async function DELETE(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  try {
    const task = await prisma.task.findFirst({ where: { id, userId }, select: { id: true } });
    if (!task) return notFound();

    await pushTaskDelete(userId, id); // first, while we still have the Google ids
    await deleteResources({ taskId: id, userId }); // uploaded files on disk + their rows
    await prisma.task.deleteMany({ where: { id, userId } });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Delete task failed:", e);
    return serverError();
  }
}
