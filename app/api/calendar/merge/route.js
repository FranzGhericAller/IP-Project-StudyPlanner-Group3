import { auth } from "@/lib/auth";
import { mergeTaskEvents } from "@/lib/mergeTaskEvents";

const DAY = 24 * 60 * 60 * 1000;

// POST /api/calendar/merge: one-time cleanup of duplicates that were imported before merging existed
export async function POST() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.json({ message: "Unauthorized" }, { status: 401 });

  try {
    const merged = await mergeTaskEvents(userId, { sinceMs: 30 * DAY });
    return Response.json({ ok: true, merged });
  } catch (e) {
    console.error("Cleanup merge failed:", e);
    return Response.json({ message: "Could not merge." }, { status: 500 });
  }
}