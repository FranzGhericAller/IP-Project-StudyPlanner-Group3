// ============================================================================
// /resources  -  the Resource Center
// Everything attached to your tasks and events (Drive links and uploaded
// files), grouped by subject. Server component: loads, then <ResourceLibrary> draws.
// ============================================================================
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { visibleResources } from "@/lib/resources";
import BackLink from "@/components/common/BackLink";
import ResourceLibrary from "@/components/resources/ResourceLibrary";

export const dynamic = "force-dynamic"; // always fresh data, no caching

export default async function ResourceCenterPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;

  const rows = await prisma.resource.findMany({
    where: { userId, ...visibleResources }, // hide attachments of deleted events
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      provider: true,
      title: true,
      url: true,
      sizeBytes: true,
      createdAt: true,
      subject: { select: { name: true } },
      task: { select: { title: true, subject: { select: { name: true } } } },
      event: { select: { title: true, subject: { select: { name: true } } } },
    },
  });

  // Plain data only (Dates -> strings) so it can be sent to the browser.
  const resources = rows.map((r) => ({
    id: r.id,
    provider: r.provider,
    title: r.title,
    url: r.url,
    sizeBytes: r.sizeBytes,
    createdAt: r.createdAt.toISOString(),
    // Use the CURRENT subject of the task/event (it may have changed since the
    // file was attached); fall back to the subject saved on the resource.
    subject: r.task?.subject?.name ?? r.event?.subject?.name ?? r.subject?.name ?? "",
    attachedTo: r.task
      ? { kind: "task", title: r.task.title }
      : r.event
      ? { kind: "event", title: r.event.title }
      : null,
  }));

  return (
    <div className="min-h-screen">
      <BackLink title="Resource Center" />
      <ResourceLibrary resources={resources} />
    </div>
  );
}
