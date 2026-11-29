// POST /api/study-sessions
// "Log study time" form: save minutes you studied, typed by hand.
// (The live timer uses the /start and /:id/stop routes instead.)
import { prisma } from "@/lib/db";
import { studySchema } from "@/lib/validators";
import { getSubjectId } from "@/lib/subjects";
import {
  getUserId,
  readJson,
  unauthorized,
  badRequest,
  validationError,
  serverError,
} from "@/lib/apiHelpers";

export async function POST(request) {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  const body = await readJson(request);
  if (!body) return badRequest();

  const parsed = studySchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  const { minutes, subject, taskId } = parsed.data;

  // No start time given = "I just finished now", so it started `minutes` ago.
  const startedAt = parsed.data.startedAt ?? new Date(Date.now() - minutes * 60 * 1000);
  const endedAt = new Date(startedAt.getTime() + minutes * 60 * 1000);

  try {
    // If a task was picked, make sure it really is this user's task.
    let task = null;
    if (taskId) {
      task = await prisma.task.findFirst({ where: { id: taskId, userId } });
      if (!task) return Response.json({ errors: { taskId: "Task not found." } }, { status: 400 });
    }

    // A typed subject wins; otherwise use the linked task's subject.
    const subjectId = subject ? await getSubjectId(userId, subject) : task?.subjectId ?? null;

    const session = await prisma.studySession.create({
      data: { userId, subjectId, taskId: task?.id ?? null, startedAt, endedAt, durationMin: minutes },
    });
    return Response.json({ ok: true, session }, { status: 201 });
  } catch (e) {
    console.error("Log study session failed:", e);
    return serverError();
  }
}
