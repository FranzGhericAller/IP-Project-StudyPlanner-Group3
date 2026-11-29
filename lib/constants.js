// ============================================================================
// lib/constants.js
// Small values that several files need. Keeping them in one place means a
// change (for example the default timezone) only has to be made once.
// ============================================================================

// Used when a user has no timezone saved (or a broken one). Our users are in
// the Philippines, so this is also the default value of users.timezone in the DB.
export const DEFAULT_TIMEZONE = "Asia/Manila";

// Time spans in milliseconds. JavaScript dates do their maths in milliseconds,
// so `Date.now() + 7 * DAY_MS` means "one week from now".
export const MINUTE_MS = 60 * 1000;
export const DAY_MS = 24 * 60 * MINUTE_MS;
