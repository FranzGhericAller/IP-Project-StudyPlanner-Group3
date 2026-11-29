"use client";
// ============================================================================
// components/study/StudyTimerProvider.js
// The "brain" of the study timer, shared by every logged-in page through
// React context (it lives in app/(app)/layout.js).
//
// Where the truth lives: the SERVER. A running timer is a study_sessions row
// with no endedAt. This component only:
//   - asks the server on page load whether a timer is running,
//   - ticks a clock every second to show the time,
//   - calls the start / stop / discard API routes.
// So a refresh, a new tab, or moving between pages never loses the timer.
//
// Any component can use it:  const timer = useStudyTimer();
//   timer.active   -> the running timer { id, startedAt, taskId, title } or null
//   timer.display  -> "12:34", ready to show
//   timer.start({ taskId, focus }), timer.stop(), timer.discard(), timer.keepGoing()
// ============================================================================
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { callApi } from "@/lib/callApi";
import { formatClock } from "@/lib/format";

const TimerContext = createContext(null);

export function useStudyTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error("useStudyTimer must be used inside <StudyTimerProvider>");
  return ctx;
}

// The focus length (25 / 45 / 60 min) is only remembered in this browser,
// per timer id. 0 = stopwatch (counts up, no limit).
const storeKey = (id) => `studyTimer:${id}`;

function readFocus(id) {
  try {
    return Number(window.localStorage.getItem(storeKey(id))) || 0;
  } catch {
    return 0;
  }
}

function saveFocus(id, minutes) {
  try {
    if (minutes > 0) window.localStorage.setItem(storeKey(id), String(minutes));
    else window.localStorage.removeItem(storeKey(id));
  } catch {
    // storage blocked: the timer still works, it just becomes a stopwatch after a refresh
  }
}

// How far this browser's clock is from the server's (in ms). If a student's
// computer clock is 3 minutes off, the timer would be wrong without this.
const clockOffset = (active) => (active?.serverNow ? new Date(active.serverNow).getTime() - Date.now() : 0);

export default function StudyTimerProvider({ children }) {
  const router = useRouter();
  const [ready, setReady] = useState(false); // false until we've asked the server
  const [active, setActive] = useState(null); // the running timer, or null
  const [offset, setOffset] = useState(0); // server clock minus browser clock
  const [focusMin, setFocusMin] = useState(0); // 0 = stopwatch
  const [now, setNow] = useState(() => Date.now()); // ticks every second while running
  const [notice, setNotice] = useState(""); // short message after stopping, e.g. "Saved 25 min"
  const [busy, setBusy] = useState(false); // a request is in progress

  // Put a timer from the server on screen (used after load and after start).
  const showTimer = useCallback((a, focus) => {
    setActive(a);
    setOffset(clockOffset(a));
    setFocusMin(focus);
    setNow(Date.now());
  }, []);

  // On page load: is a timer already running (from a refresh, a new tab, another page)?
  useEffect(() => {
    let cancelled = false; // ignore the answer if the page closed before it arrived
    callApi("/api/study-sessions/active", "GET").then(({ ok, data }) => {
      if (cancelled) return;
      if (ok && data.active) showTimer(data.active, readFocus(data.active.id));
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [showTimer]);

  // While a timer runs, update `now` every second so the display moves.
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 1000);
    // Browsers slow down timers in background tabs; catch up when the tab is shown again.
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active]);

  // Hide the "Saved 25 min" message after 6 seconds.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const start = useCallback(
    async ({ taskId = "", subject = "", focus = 0 } = {}) => {
      setBusy(true);
      const { ok, data } = await callApi("/api/study-sessions/start", "POST", { taskId, subject });
      setBusy(false);

      // 201 = started. 409 = one was already running, so show that one instead.
      if (data?.active) {
        if (ok) saveFocus(data.active.id, focus);
        showTimer(data.active, ok ? focus : readFocus(data.active.id));
      }
      return ok ? { ok: true } : { ok: false, message: data?.message || "Could not start the timer." };
    },
    [showTimer]
  );

  const stop = useCallback(async () => {
    if (!active) return;
    setBusy(true);
    const { ok, data } = await callApi(`/api/study-sessions/${active.id}/stop`, "POST");
    setBusy(false);

    if (!ok) {
      setNotice(data?.message || "Could not stop the timer.");
      return;
    }
    saveFocus(active.id, 0);
    setActive(null);
    setFocusMin(0);
    setNotice(data.discarded ? "Under a minute, so nothing was saved." : `Saved ${data.minutes} min of study time.`);
    router.refresh(); // re-load server data: "Hours logged", the calendar, the streak
  }, [active, router]);

  const discard = useCallback(async () => {
    if (!active) return;
    if (!window.confirm("Discard this session? Nothing will be saved.")) return;
    setBusy(true);
    const { ok, data } = await callApi(`/api/study-sessions/${active.id}`, "DELETE");
    setBusy(false);

    if (!ok) {
      setNotice(data?.message || "Could not discard the timer.");
      return;
    }
    saveFocus(active.id, 0);
    setActive(null);
    setFocusMin(0);
    setNotice("Timer discarded.");
  }, [active]);

  // Focus time is up but you want to continue: switch to a stopwatch.
  const keepGoing = useCallback(() => {
    if (!active) return;
    saveFocus(active.id, 0);
    setFocusMin(0);
  }, [active]);

  // Everything the components need, worked out from the state above.
  // useMemo = only recompute when one of the listed values changes.
  const value = useMemo(() => {
    const startMs = active ? new Date(active.startedAt).getTime() : 0;
    const elapsedSec = active ? Math.max(0, Math.floor((now + offset - startMs) / 1000)) : 0;
    const remainingSec = active && focusMin > 0 ? focusMin * 60 - elapsedSec : null; // null = stopwatch
    const timeUp = remainingSec !== null && remainingSec <= 0;
    let display = "";
    if (active) display = remainingSec !== null ? formatClock(remainingSec) : formatClock(elapsedSec);

    return {
      ready,
      active,
      busy,
      notice,
      focusMin,
      elapsedSec,
      remainingSec,
      timeUp,
      display,
      start,
      stop,
      discard,
      keepGoing,
    };
  }, [ready, active, busy, notice, focusMin, now, offset, start, stop, discard, keepGoing]);

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}
