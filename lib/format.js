// ============================================================================
// lib/format.js
// Small "turn a value into display text" helpers, shared by many components.
// Pure functions: no database, no React, so they work on the server and in the browser.
// ============================================================================

// Minutes -> short text. 75 -> "1h 15m", 45 -> "45m", 120 -> "2h"
export function formatMinutes(min) {
  const m = Math.max(0, Math.round(min || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r}m`;
  return r === 0 ? `${h}h` : `${h}h ${r}m`;
}

// Seconds -> stopwatch text. 65 -> "1:05", 3725 -> "1:02:05"
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

// File size -> text. 2048 -> "2 KB", 3_500_000 -> "3.3 MB"
export function formatSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// ISO date string -> the value an <input type="datetime-local"> expects,
// in the browser's own timezone. "2026-11-20T06:30:00.000Z" -> "2026-11-20T14:30" (in Manila)
export function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
