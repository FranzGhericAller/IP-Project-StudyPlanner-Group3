// ============================================================================
// /   -  the Dashboard
//
// This is a SERVER component: it runs on the server, so it can read the
// database directly with Prisma (no API call needed). It loads everything,
// turns it into plain data (Dates -> ISO strings), and passes it to the
// <Dashboard> CLIENT component, which draws it and handles the clicks.
// ============================================================================
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { DAY_MS } from "@/lib/constants";
import { resourceSelect, visibleResources } from "@/lib/resources";
import { summarize } from "@/lib/progress";
import Dashboard from "@/components/dashboard/Dashboard";

export const dynamic = "force-dynamic"; // always load fresh data, never cache this page

export default async function DashboardPage() {
  // The layout checks the login too, but Next.js runs layout and page at the
  // same time, so the page must check on its own.
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;

  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * DAY_MS);

  // The calendar gets 2 months back to 6 months ahead, so you can browse
  // weeks and months without loading again.
  const from = new Date(now.getTime() - 60 * DAY_MS);
  const to = new Date(now.getTime() + 180 * DAY_MS);

  // Promise.all runs all the queries at the same time instead of one by one.
  const [
    openTasks,
    doneTasks,
    total,
    completed,
    upcoming,
    studyTotal,
    dueTasks,
    events,
    recentRows,
    resourceCount,
    studyRows,
    me,
    streakRows,
  ] = await Promise.all([
    // sidebar: open tasks (sorted below)
    prisma.task.findMany({
      where: { userId, status: "TODO" },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { subject: { select: { name: true } } },
    }),
    // sidebar: the "Completed" list
    prisma.task.findMany({
      where: { userId, status: "DONE" },
      orderBy: { completedAt: "desc" },
      take: 15,
      include: { subject: { select: { name: true } } },
    }),
    // progress box numbers
    prisma.task.count({ where: { userId } }),
    prisma.task.count({ where: { userId, status: "DONE" } }),
    prisma.task.count({ where: { userId, status: "TODO", dueAt: { gte: now, lte: weekAhead } } }),
    prisma.studySession.aggregate({ where: { userId }, _sum: { durationMin: true } }),
    // calendar: tasks with a due date, and events
    prisma.task.findMany({ where: { userId, dueAt: { gte: from, lte: to } } }),
    prisma.event.findMany({ where: { userId, deletedAt: null, startAt: { gte: from, lte: to } } }),
    // sidebar: the 4 newest resources, and how many there are in total
    prisma.resource.findMany({
      where: { userId, ...visibleResources },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: resourceSelect,
    }),
    prisma.resource.count({ where: { userId, ...visibleResources } }),
    // calendar: finished study sessions
    prisma.studySession.findMany({
      where: { userId, endedAt: { not: null }, startedAt: { gte: from, lte: to } },
      orderBy: { startedAt: "desc" },
      take: 300,
      select: {
        id: true,
        startedAt: true,
        durationMin: true,
        task: { select: { title: true } },
        subject: { select: { name: true } },
      },
    }),
    // the user's timezone and weekly goal
    prisma.user.findUnique({ where: { id: userId }, select: { timezone: true, weeklyGoalMin: true } }),
    // study sessions of the last ~13 months, for the weekly goal and the streak
    prisma.studySession.findMany({
      where: {
        userId,
        endedAt: { not: null },
        durationMin: { gt: 0 },
        startedAt: { gte: new Date(now.getTime() - 400 * DAY_MS) },
      },
      select: { startedAt: true, durationMin: true },
    }),
  ]);

  // Soonest due date first; tasks without a due date go last (newest first).
  const sortedOpen = [...openTasks].sort((a, b) => {
    if (a.dueAt && b.dueAt) return a.dueAt - b.dueAt;
    if (a.dueAt) return -1;
    if (b.dueAt) return 1;
    return b.createdAt - a.createdAt;
  });

  // Database row -> the small object the task list needs.
  const toItem = (t) => ({
    id: t.id,
    name: t.title,
    subject: t.subject?.name ?? "",
    priority: t.priority,
    linked: Boolean(t.googleTaskId), // true = also in Google Tasks
    dueAt: t.dueAt ? t.dueAt.toISOString() : null,
  });

  const tasks = sortedOpen.slice(0, 30).map(toItem);
  const completedTasks = doneTasks.map(toItem);

  const recentResources = recentRows.map((r) => ({
    id: r.id,
    provider: r.provider,
    title: r.title,
    url: r.url,
  }));

  const stats = {
    total,
    completed,
    upcoming,
    minutes: studyTotal._sum.durationMin ?? 0,
  };

  // Tasks, events and study sessions in ONE list for the calendar.
  //   id    = unique across all three kinds (React needs unique keys)
  //   refId = the real database id (the side panel uses it to load details)
  const calendarItems = [
    ...dueTasks.map((t) => ({
      id: `task-${t.id}`,
      refId: t.id,
      kind: "task",
      title: t.title,
      at: t.dueAt.toISOString(),
      priority: t.priority,
      done: t.status === "DONE",
      linked: Boolean(t.googleTaskId),
    })),
    ...events.map((e) => ({
      id: `event-${e.id}`,
      refId: e.id,
      kind: "event",
      title: e.title,
      at: e.startAt.toISOString(),
      endAt: e.endAt.toISOString(),
      allDay: e.allDay,
      linked: Boolean(e.googleEventId),
    })),
    ...studyRows.map((s) => ({
      id: `study-${s.id}`,
      refId: s.id,
      kind: "study",
      title: s.task?.title ?? s.subject?.name ?? "Study session",
      at: s.startedAt.toISOString(),
      minutes: s.durationMin,
    })),
  ];

  // Weekly goal, streak and today's minutes, all in the user's own timezone.
  const summary = summarize({ sessions: streakRows, tz: me?.timezone, goalMin: me?.weeklyGoalMin ?? 600 });
  const weekly = {
    goalMin: summary.goalMin,
    weekMinutes: summary.weekMinutes,
    todayMinutes: summary.todayMinutes,
    percent: summary.percent,
    currentStreak: summary.currentStreak,
    studiedToday: summary.studiedToday,
  };

  return (
    <Dashboard
      tasks={tasks}
      completedTasks={completedTasks}
      stats={stats}
      calendarItems={calendarItems}
      recentResources={recentResources}
      resourceCount={resourceCount}
      weekly={weekly}
    />
  );
}
