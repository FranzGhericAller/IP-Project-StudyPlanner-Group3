// POST /api/study-sessions/:id/stop
// Stops the running timer and saves how many minutes it ran.
import { prisma } from "@/lib/db";
import { MAX_SESSION_MINUTES } from "@/lib/studyTimer";
import { getUserId, unauthorized, notFound, serverError } from "@/lib/apiHelpers";

export async function POST(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  try {
    const session = await prisma.studySession.findFirst({ where: { id, userId, endedAt: null } });
    if (!session) return notFound(); // not yours, or already stopped

    // The SERVER's clock decides the length, so a wrong clock on the
    // student's computer can't change it.
    const now = new Date();
    const raw = Math.floor((now.getTime() - session.startedAt.getTime()) / 60000);

    // Under a minute is not worth saving: remove the row.
    if (raw < 1) {
      await prisma.studySession.deleteMany({ where: { id, userId } });
      return Response.json({ ok: true, discarded: true, minutes: 0 });
    }

    // A timer someone forgot overnight is cut to 24 hours.
    const minutes = Math.min(raw, MAX_SESSION_MINUTES);
    const endedAt =
      raw > MAX_SESSION_MINUTES ? new Date(session.startedAt.getTime() + MAX_SESSION_MINUTES * 60000) : now;

    // `endedAt: null` in the where: if two tabs press Stop at once, only one wins.
    await prisma.studySession.updateMany({
      where: { id, userId, endedAt: null },
      data: { endedAt, durationMin: minutes },
    });
    return Response.json({ ok: true, minutes });
  } catch (e) {
    console.error("Stop timer failed:", e);
    return serverError();
  }
}
