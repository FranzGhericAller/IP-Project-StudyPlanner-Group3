// ============================================================================
// /today  -  the Today page
// Server component: loads the rows with Prisma, lets lib/today.js sort them
// into days (in the user's timezone), and hands the result to <TodayView>.
// ============================================================================
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildToday, queryWindow } from "@/lib/today";
import TodayView from "@/components/today/TodayView";

export const dynamic = "force-dynamic"; // always fresh data, no caching

export default async function TodayPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;

  const now = new Date();
  const { from, to, examTo, studySince } = queryWindow(now);
  const withSubject = { subject: { select: { name: true } } };

  const [tasks, events, examTasks, examEvents, sessions, me] = await Promise.all([
    // Open tasks due before the window ends (this includes everything overdue),
    // plus done tasks inside the window so a ticked task can be un-ticked.
    prisma.task.findMany({
      where: {
        userId,
        OR: [
          { status: "TODO", dueAt: { lt: to } },
          { status: "DONE", dueAt: { gte: from, lt: to } },
        ],
      },
      orderBy: { dueAt: "desc" }, // with a huge backlog, keep the newest 400
      take: 400,
      include: withSubject,
    }),
    prisma.event.findMany({
      where: { userId, deletedAt: null, startAt: { gte: from, lt: to } },
      include: withSubject,
    }),
    // Exams can be weeks away, so they get their own queries.
    prisma.task.findMany({
      where: { userId, isExam: true, status: "TODO", dueAt: { gte: from, lt: examTo } },
      orderBy: { dueAt: "asc" },
      take: 12,
      include: withSubject,
    }),
    prisma.event.findMany({
      where: { userId, isExam: true, deletedAt: null, endAt: { gte: now }, startAt: { lt: examTo } },
      orderBy: { startAt: "asc" },
      take: 12,
      include: withSubject,
    }),
    // Study sessions of the last 9 days: today's total + "studied for this exam" numbers.
    prisma.studySession.findMany({
      where: { userId, endedAt: { not: null }, durationMin: { gt: 0 }, startedAt: { gte: studySince } },
      select: { startedAt: true, durationMin: true, subjectId: true, task: { select: { subjectId: true } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);

  const data = buildToday({ tasks, events, examTasks, examEvents, sessions, tz: me?.timezone, now });

  return <TodayView data={data} />;
}
