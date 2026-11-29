// /events/:id/edit  -  "Edit event"
// Loads the event, then shows the SAME <EventForm> as "Add event", filled in.
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import EventForm from "@/components/forms/EventForm";

export const dynamic = "force-dynamic";

export default async function EditEventPage({ params }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  // userId in the where = you can't open someone else's event
  const event = await prisma.event.findFirst({
    where: { id, userId: session.user.id, deletedAt: null },
    include: { subject: true },
  });
  if (!event) notFound();

  return (
    <EventForm
      eventId={event.id}
      linked={Boolean(event.googleEventId)} // shows "also updates Google Calendar"
      allDay={event.allDay}
      initial={{
        title: event.title,
        subject: event.subject?.name ?? "",
        startAt: event.startAt.toISOString(),
        endAt: event.endAt.toISOString(),
        description: event.description ?? "",
        // Without this the box would start unticked, and saving would remove the exam mark.
        isExam: event.isExam,
      }}
    />
  );
}
