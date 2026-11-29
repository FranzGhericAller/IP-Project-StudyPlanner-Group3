// /tasks/:id/edit  -  "Edit task"
// Loads the task, then shows the SAME <TaskForm> as "Add task", filled in.
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import TaskForm from "@/components/forms/TaskForm";

export const dynamic = "force-dynamic";

export default async function EditTaskPage({ params }) {
  const { id } = await params; // params is a Promise in Next.js 16
  const session = await auth();
  if (!session?.user) redirect("/login");

  // userId in the where = you can't open someone else's task
  const task = await prisma.task.findFirst({
    where: { id, userId: session.user.id },
    include: { subject: true },
  });
  if (!task) notFound(); // shows the 404 page

  return (
    <TaskForm
      taskId={task.id}
      initial={{
        title: task.title,
        subject: task.subject?.name ?? "",
        dueAt: task.dueAt ? task.dueAt.toISOString() : "",
        priority: task.priority,
        notes: task.notes ?? "",
        // Without this the box would start unticked, and saving would remove the exam mark.
        isExam: task.isExam,
      }}
    />
  );
}
