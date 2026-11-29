// DELETE /api/resources/:id
// Removes one attachment. For an uploaded file, the file on disk is deleted too.
import { deleteResources } from "@/lib/resources";
import { prisma } from "@/lib/db";
import { getUserId, unauthorized, notFound, serverError } from "@/lib/apiHelpers";

export const runtime = "nodejs"; // we touch the file system, which needs Node.js

export async function DELETE(request, { params }) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  try {
    const found = await prisma.resource.findFirst({ where: { id, userId }, select: { id: true } });
    if (!found) return notFound();

    await deleteResources({ id, userId }); // row + file on disk
    return Response.json({ ok: true });
  } catch (e) {
    console.error("Delete resource failed:", e);
    return serverError();
  }
}
