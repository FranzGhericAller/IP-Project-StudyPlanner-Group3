// DELETE /api/study-sessions/:id
// Throws away a RUNNING timer without saving it (the ✕ on the timer bar).
// `endedAt: null` in the where means saved sessions can never be deleted here.
import { prisma } from "@/lib/db";
import { getUserId, unauthorized, notFound, serverError } from "@/lib/apiHelpers";

export async function DELETE(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  try {
    const result = await prisma.studySession.deleteMany({ where: { id, userId, endedAt: null } });
    if (result.count === 0) return notFound();
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Discard timer failed:", e);
    return serverError();
  }
}
