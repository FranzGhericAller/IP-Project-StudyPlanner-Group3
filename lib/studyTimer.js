// ============================================================================
// lib/studyTimer.js  (server only)
// Shared by the study timer routes in app/api/study-sessions.
//
// A RUNNING timer is simply a study_sessions row whose endedAt is still NULL.
// Stopping the timer fills in endedAt and durationMin.
// ============================================================================

// Longest session we save: 24 hours. A timer someone forgot overnight is cut
// to this, and the "Log study time" form has the same limit.
export const MAX_SESSION_MINUTES = 1440;

// What to load together with a running session, to give it a title.
export const activeInclude = {
  task: { select: { title: true } },
  subject: { select: { name: true } },
};

// The running timer as the browser needs it.
// serverNow lets the browser notice if its own clock is a bit off and correct for it.
export function toActive(session) {
  return {
    id: session.id,
    startedAt: session.startedAt.toISOString(),
    taskId: session.taskId,
    title: session.task?.title ?? session.subject?.name ?? "Study session",
    serverNow: new Date().toISOString(),
  };
}
