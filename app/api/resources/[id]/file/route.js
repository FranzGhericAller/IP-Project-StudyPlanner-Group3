// GET /api/resources/:id/file
// Sends an uploaded file to the browser. Only its owner can open it, because
// we check the login and the userId before reading the file from disk.
import { readFile } from "node:fs/promises";
import { prisma } from "@/lib/db";
import { safePath } from "@/lib/resources";
import { getUserId, unauthorized, notFound } from "@/lib/apiHelpers";

export const runtime = "nodejs"; // reading files needs Node.js

export async function GET(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  try {
    const resource = await prisma.resource.findFirst({ where: { id, userId, provider: "LOCAL" } });
    if (!resource?.storagePath) return notFound();

    const full = safePath(resource.storagePath);
    if (!full) return notFound();

    const data = await readFile(full);
    const mime = resource.mimeType || "application/octet-stream";
    // PDFs and images open in a browser tab; everything else downloads.
    const inline = mime === "application/pdf" || mime.startsWith("image/");
    const name = encodeURIComponent(resource.originalName || "file");

    return new Response(data, {
      headers: {
        "Content-Type": mime,
        "Content-Length": String(data.length),
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${name}`,
        // stops the browser from guessing a different (maybe dangerous) type
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return notFound(); // the row exists but the file is missing on disk
  }
}
