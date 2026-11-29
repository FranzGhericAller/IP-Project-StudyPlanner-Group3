// GET /api/study-sessions/active
// The timer that is running right now, or { active: null }.
// The browser asks this on every page load, so a running timer survives a
// refresh, a new tab, or moving to another page.
import { prisma } from "@/lib/db";
import { activeInclude, toActive } from "@/lib/studyTimer";
import { getUserId, unauthorized, serverError } from "@/lib/apiHelpers";

export async function GET() {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  try {
    const session = await prisma.studySession.findFirst({
      where: { userId, endedAt: null },
      orderBy: { startedAt: "desc" },
      include: activeInclude,
    });
    return Response.json({ active: session ? toActive(session) : null });
  } catch (e) {
    console.error("Load active timer failed:", e);
    return serverError();
  }
}
