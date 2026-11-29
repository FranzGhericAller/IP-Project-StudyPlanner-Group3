// POST /api/calendar/merge
// One-time cleanup: merges duplicates (Google Task + Calendar event) that were
// imported in the last 30 days, before automatic merging existed.
// Nothing in the app calls this; run it once from the browser console with
//   fetch("/api/calendar/merge", { method: "POST" }).then(r => r.json())
import { DAY_MS } from "@/lib/constants";
import { mergeTaskEvents } from "@/lib/google/mergeTaskEvents";
import { getUserId, unauthorized, serverError } from "@/lib/apiHelpers";

export async function POST() {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  try {
    const merged = await mergeTaskEvents(userId, { sinceMs: 30 * DAY_MS });
    return Response.json({ ok: true, merged });
  } catch (e) {
    console.error("Cleanup merge failed:", e);
    return serverError("Could not merge.");
  }
}
