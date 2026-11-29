// /api/events
//   GET  -> list all my events
//   POST -> add an event (and copy it to Google Calendar if Google is connected)
import { prisma } from "@/lib/db";
import { eventSchema } from "@/lib/validators";
import { getSubjectId } from "@/lib/subjects";
import { pushEventCreate } from "@/lib/google/pushEvents";
import {
  getUserId,
  readJson,
  unauthorized,
  badRequest,
  validationError,
  serverError,
} from "@/lib/apiHelpers";

// GET /api/events: all my events, earliest first
export async function GET() {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  try {
    const events = await prisma.event.findMany({
      where: { userId, deletedAt: null }, // deletedAt set = deleted (hidden)
      orderBy: { startAt: "asc" },
    });
    return Response.json({ events });
  } catch (e) {
    console.error("List events failed:", e);
    return serverError();
  }
}

// POST /api/events: add an event
export async function POST(request) {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  const body = await readJson(request);
  if (!body) return badRequest();

  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  const { title, subject, description, startAt, endAt, isExam } = parsed.data;

  try {
    const subjectId = await getSubjectId(userId, subject);
    const event = await prisma.event.create({
      data: {
        userId,
        subjectId,
        title,
        description: description || null,
        startAt,
        endAt,
        isExam: isExam ?? false,
        source: "LOCAL", // made in the app (it still gets a googleEventId after the push)
      },
    });
    await pushEventCreate(userId, event.id); // never throws
    return Response.json({ ok: true, event }, { status: 201 });
  } catch (e) {
    console.error("Create event failed:", e);
    return serverError();
  }
}
