// ============================================================================
// lib/resources.js  (server only)
// Helpers for "resources": things attached to a task or an event.
//   DRIVE = a Google Drive / Docs link (we only store the URL)
//   LOCAL = a file uploaded into the app (saved on disk in /storage/uploads)
// ============================================================================
import path from "node:path";
import { unlink } from "node:fs/promises";
import { prisma } from "@/lib/db";

// Uploaded files are saved here. It is OUTSIDE /public on purpose: files in
// /public can be opened by anyone, but these are only served by our own
// login-checked route (app/api/resources/[id]/file/route.js).
export const STORAGE_ROOT = path.join(process.cwd(), "storage", "uploads");
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

// The only file types we accept. We decide the type from the file extension,
// never from what the browser claims, so nobody can upload an .html file
// pretending to be a PDF.
export const ALLOWED_TYPES = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".csv": "text/csv",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".zip": "application/zip",
};

// Columns the browser is allowed to see. storagePath is never sent out,
// so nobody learns where files live on the server.
export const resourceSelect = {
  id: true,
  provider: true,
  title: true,
  url: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
};

// Prisma filter: "resources that are not on a deleted event".
// Events synced from Google are soft deleted (deletedAt is set, the row stays),
// so their attachments must be hidden too.
export const visibleResources = { OR: [{ eventId: null }, { event: { deletedAt: null } }] };

// Stored relative path -> full path on disk. Returns null for anything that
// would land outside STORAGE_ROOT (for example "../../etc/passwd").
export function safePath(relPath) {
  const full = path.resolve(STORAGE_ROOT, relPath);
  return full.startsWith(STORAGE_ROOT + path.sep) ? full : null;
}

// Keeps letters, numbers, dots, dashes, spaces and brackets. Everything else becomes "_".
export function cleanFileName(name) {
  return (name || "file").replace(/[^\w.\- ()]/g, "_").slice(0, 150);
}

// Accepts only https links on drive.google.com or docs.google.com.
// Returns { url, externalId, label } or null if it isn't a Drive link.
export function parseDriveLink(raw) {
  let url;
  try {
    url = new URL(raw.trim());
  } catch {
    return null; // not a URL at all
  }
  if (url.protocol !== "https:") return null;
  if (url.hostname !== "drive.google.com" && url.hostname !== "docs.google.com") return null;

  // Drive links look like /file/d/<id>/view or /drive/folders/<id> or ?id=<id>
  const match = url.pathname.match(/\/(?:d|folders)\/([\w-]+)/);
  const externalId = match?.[1] ?? url.searchParams.get("id") ?? null;

  // A friendly default name, used when the user doesn't type one.
  let label = "Google Drive file";
  if (url.hostname === "docs.google.com") {
    if (url.pathname.startsWith("/document")) label = "Google Doc";
    else if (url.pathname.startsWith("/spreadsheets")) label = "Google Sheet";
    else if (url.pathname.startsWith("/presentation")) label = "Google Slides";
    else if (url.pathname.startsWith("/forms")) label = "Google Form";
  } else if (url.pathname.includes("/folders/")) {
    label = "Google Drive folder";
  }

  return { url: url.toString(), externalId, label };
}

// Finds the task or event a resource will be attached to, and checks that it
// belongs to this user. Returns the ids to save on the resource, or null.
export async function resolveTarget(userId, type, id) {
  if (type === "task") {
    const t = await prisma.task.findFirst({
      where: { id, userId },
      select: { id: true, subjectId: true },
    });
    return t ? { taskId: t.id, eventId: null, subjectId: t.subjectId } : null;
  }
  if (type === "event") {
    const e = await prisma.event.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true, subjectId: true },
    });
    return e ? { taskId: null, eventId: e.id, subjectId: e.subjectId } : null;
  }
  return null;
}

// Removes an uploaded file from disk. Missing files are ignored.
export async function removeStoredFile(storagePath) {
  if (!storagePath) return;
  const full = safePath(storagePath);
  if (full) await unlink(full).catch(() => {}); // already gone = fine
}

// Deletes resources (rows AND uploaded files) that match `where`,
// for example { taskId: "abc", userId }.
//
// Why this exists: deleting a task makes MySQL delete its resource ROWS by
// itself (onDelete: Cascade in the schema), but MySQL cannot delete the FILES
// on disk. Calling this first means no orphan files are left behind.
export async function deleteResources(where) {
  const rows = await prisma.resource.findMany({
    where,
    select: { id: true, provider: true, storagePath: true },
  });
  if (rows.length === 0) return;

  await prisma.resource.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
  for (const r of rows) {
    if (r.provider === "LOCAL") await removeStoredFile(r.storagePath);
  }
}
