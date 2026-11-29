// /api/events/:id   (one event)
//   GET    -> details for the side panel (with its attachments)
//   PUT    -> edit the event
//   DELETE -> delete the event (and its uploaded files)
//
// Same safety rule as the tasks routes: `userId` is always in the "where".
// `deletedAt: null` skips events that were deleted (soft delete, see DELETE).
import { prisma } from "@/lib/db";
import { eventSchema } from "@/lib/validators";
import { getSubjectId } from "@/lib/subjects";
import { deleteResources, resourceSelect } from "@/lib/resources";
import { pushEventUpdate, pushEventDelete } from "@/lib/google/pushEvents";
import {
  getUserId,
  readJson,
  unauthorized,
  badRequest,
  notFound,
  validationError,
  serverError,
} from "@/lib/apiHelpers";

// GET /api/events/:id
export async function GET(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  try {
    const event = await prisma.event.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        subject: { select: { name: true } },
        resources: { select: resourceSelect, orderBy: { createdAt: "desc" } },
      },
    });
    if (!event) return notFound();
    return Response.json({ event });
  } catch (e) {
    console.error("Load event failed:", e);
    return serverError();
  }
}

// PUT /api/events/:id   body: the same fields as "Add event"
export async function PUT(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const body = await readJson(request);
  if (!body) return badRequest();

  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  const { title, subject, description, startAt, endAt, isExam } = parsed.data;

  try {
    const subjectId = await getSubjectId(userId, subject);
    const result = await prisma.event.updateMany({
      where: { id, userId, deletedAt: null },
      data: {
        title,
        subjectId,
        description: description || null,
        startAt,
        endAt,
        ...(isExam !== undefined && { isExam }), // only change it if the form sent it
      },
    });
    if (result.count === 0) return notFound();
    await pushEventUpdate(userId, id);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Edit event failed:", e);
    return serverError();
  }
}

// DELETE /api/events/:id
export async function DELETE(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  try {
    const event = await prisma.event.findFirst({
      where: { id, userId, deletedAt: null },
      select: { googleEventId: true },
    });
    if (!event) return notFound();

    // Attachments go away with the event (files on disk + rows).
    await deleteResources({ eventId: id, userId });

    if (event.googleEventId) {
      // Linked to Google: delete it there, then only HIDE our row (soft delete).
      // Keeping the row stops the next sync from importing the event again
      // before Google has finished deleting it.
      await pushEventDelete(userId, id);
      await prisma.event.updateMany({ where: { id, userId }, data: { deletedAt: new Date() } });
    } else {
      // Only in the app: really delete the row.
      await prisma.event.deleteMany({ where: { id, userId } });
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Delete event failed:", e);
    return serverError();
  }
}
