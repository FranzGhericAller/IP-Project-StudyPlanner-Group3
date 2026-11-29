// PUT /api/tasks/:id/notes   body: { notes }
// Saves the notes typed in the side panel (it saves when you click away from
// the box). Also sent to Google Tasks if the task is linked.
import { prisma } from "@/lib/db";
import { notesSchema } from "@/lib/validators";
import { pushTaskUpdate } from "@/lib/google/pushTasks";
import {
  getUserId,
  readJson,
  unauthorized,
  badRequest,
  notFound,
  validationError,
  serverError,
} from "@/lib/apiHelpers";

export async function PUT(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const body = await readJson(request);
  if (!body) return badRequest();

  const parsed = notesSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const result = await prisma.task.updateMany({
      where: { id, userId },
      data: { notes: parsed.data.notes || null }, // "" is saved as NULL
    });
    if (result.count === 0) return notFound();
    await pushTaskUpdate(userId, id);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Save task notes failed:", e);
    return serverError();
  }
}
