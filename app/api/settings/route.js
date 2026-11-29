// /api/settings
//   GET   -> my settings
//   PATCH -> save one or more settings (the Settings page saves one switch at a time)
// Settings are columns on the `users` table.
import { prisma } from "@/lib/db";
import { settingsSchema } from "@/lib/validators";
import {
  getUserId,
  readJson,
  unauthorized,
  badRequest,
  validationError,
  serverError,
} from "@/lib/apiHelpers";

// The only columns these routes read or write. Never the password hash.
const select = {
  emailNotifications: true,
  darkMode: true,
  autoSync: true,
  autoSyncMinutes: true,
  weeklyGoalMin: true,
};

export async function GET() {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  try {
    const settings = await prisma.user.findUnique({ where: { id: userId }, select });
    return Response.json({ settings });
  } catch (e) {
    console.error("Load settings failed:", e);
    return serverError();
  }
}

export async function PATCH(request) {
  const userId = await getUserId();
  if (!userId) return unauthorized();

  const body = await readJson(request);
  if (!body) return badRequest();

  // Zod drops any field that isn't in settingsSchema, so nobody can change
  // their email or password through this route.
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const settings = await prisma.user.update({ where: { id: userId }, data: parsed.data, select });
    return Response.json({ ok: true, settings });
  } catch (e) {
    console.error("Save settings failed:", e);
    return serverError();
  }
}
