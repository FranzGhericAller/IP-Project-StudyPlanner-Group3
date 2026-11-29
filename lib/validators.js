// ============================================================================
// lib/validators.js
// Zod rules for EVERYTHING the browser sends to our API.
//
// Why: the browser can send anything (a bug, or someone using curl). Before we
// save, each route runs `schema.safeParse(body)`:
//   - success -> parsed.data is clean (trimmed, right types)
//   - failure -> we send the messages back and the form shows them under each input
// ============================================================================
import { z } from "zod";

// ---- reusable pieces --------------------------------------------------------

// Trim and lowercase first, then check it looks like an email.
// Lowercasing means "Ana@School.edu" and "ana@school.edu" are the same account.
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

// Subjects are typed freely ("Web Dev"). lib/subjects.js turns the name into a row.
const subject = z.string().trim().max(60, "Subject is too long.").optional();

// The browser sends an ISO date string, or "" for "no date".
// We turn it into a Date, or null for "".
const optionalDate = z
  .string()
  .optional()
  .transform((v) => (v ? new Date(v) : null))
  .refine((d) => d === null || !Number.isNaN(d.getTime()), "Enter a valid date.");

// ---- accounts ---------------------------------------------------------------

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(80, "Name is too long."),
  email,
  // bcrypt only uses the first 72 characters, so we don't allow longer.
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters."),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required."),
});

// ---- tasks ------------------------------------------------------------------

// Same rules for adding (POST) and editing (PUT) a task.
export const taskSchema = z.object({
  title: z.string().trim().min(1, "Task name is required.").max(191, "Task name is too long."),
  subject,
  dueAt: optionalDate,
  priority: z.enum(["HIGH", "MED", "LOW"]),
  notes: z.string().trim().max(5000, "Notes are too long.").optional(),
  isExam: z.boolean().optional(),
});

// Ticking a task done / not done.
export const taskStatusSchema = z.object({
  status: z.enum(["TODO", "DONE"]),
});

// ---- events -----------------------------------------------------------------

export const eventSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required.").max(191, "Title is too long."),
    subject,
    description: z.string().trim().max(5000, "Description is too long.").optional(),
    isExam: z.boolean().optional(),
    // z.coerce.date turns the ISO string into a Date.
    startAt: z.coerce.date({ error: "Enter a valid start time." }),
    endAt: z.coerce.date({ error: "Enter a valid end time." }),
  })
  // A rule that looks at two fields at once. The message goes under "endAt".
  .refine((d) => d.endAt > d.startAt, {
    message: "End must be after the start.",
    path: ["endAt"],
  });

// ---- study time -------------------------------------------------------------

// "Log study time" form (typing the minutes by hand).
export const studySchema = z.object({
  minutes: z.coerce
    .number({ error: "Enter the minutes studied." })
    .int("Use whole minutes.")
    .min(1, "Enter at least 1 minute.")
    .max(1440, "That is more than 24 hours."),
  startedAt: optionalDate, // blank = "I just finished now"
  subject,
  taskId: z.string().optional(),
});

// Starting the live study timer.
export const startTimerSchema = z.object({
  taskId: z.string().optional(),
  subject,
});

// ---- settings ---------------------------------------------------------------

// Every field is optional: the Settings page saves one switch at a time.
export const settingsSchema = z.object({
  emailNotifications: z.boolean().optional(),
  darkMode: z.boolean().optional(),
  autoSync: z.boolean().optional(),
  autoSyncMinutes: z.number().int().min(1).max(60).optional(),
  weeklyGoalMin: z
    .number()
    .int()
    .min(30, "Use at least 30 minutes.")
    .max(6000, "Use at most 100 hours.")
    .optional(),
});

// ---- details panel (notes and attachments) ----------------------------------

export const notesSchema = z.object({
  notes: z.string().trim().max(5000, "Notes are too long."),
});

// Attaching a Google Drive link to a task or an event.
export const driveLinkSchema = z.object({
  targetType: z.enum(["task", "event"]),
  targetId: z.string().min(1),
  url: z.string().trim().min(1, "Paste a Google Drive link."),
  title: z.string().trim().max(150, "Name is too long.").optional(),
});
