import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getLatestPlanByUser, getPlanByIdForUser } from "@/lib/plan-store";

export async function GET(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const planId = searchParams.get("planId");

    const plan = planId
      ? await getPlanByIdForUser(planId, userId)
      : await getLatestPlanByUser(userId);

    if (!plan) {
      return NextResponse.json({ dashboard: null });
    }

    const totalTasks = plan.tasks.length;
    const completedTasks = plan.tasks.filter((task: { completed: boolean }) => task.completed)
      .length;
    const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const byDateMap = new Map<string, { date: string; completed: number; total: number }>();
    const topicMap = new Map<string, { topic: string; completed: number; total: number }>();

    for (const task of plan.tasks) {
      const effectiveDate = task.rescheduledDate || task.date;
      const dateEntry = byDateMap.get(effectiveDate) ?? {
        date: effectiveDate,
        completed: 0,
        total: 0,
      };

      dateEntry.total += 1;
      if (task.completed) {
        dateEntry.completed += 1;
      }
      byDateMap.set(effectiveDate, dateEntry);

      for (const topic of task.topics) {
        const topicEntry = topicMap.get(topic) ?? { topic, completed: 0, total: 0 };
        topicEntry.total += 1;
        if (task.completed) {
          topicEntry.completed += 1;
        }
        topicMap.set(topic, topicEntry);
      }
    }

    const activityByDate = Array.from(byDateMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    const topicProgress = Array.from(topicMap.values()).map((item) => ({
      ...item,
      progress: item.total ? Math.round((item.completed / item.total) * 100) : 0,
    }));

    const weekStats = plan.weeklyMilestones.map((milestone: { week: number; goal: string }) => {
      const startDay = (milestone.week - 1) * 7 + 1;
      const endDay = startDay + 6;
      const weekTasks = plan.tasks.filter(
        (task: { day: number }) => task.day >= startDay && task.day <= endDay
      );
      const completedWeek = weekTasks.filter((task: { completed: boolean }) => task.completed).length;
      const achieved = weekTasks.length > 0 && completedWeek === weekTasks.length;

      return {
        ...milestone,
        achieved,
      };
    });

    // Streak: consecutive days up to today with all tasks completed.
    const sortedDates = activityByDate.map((x) => x.date).sort();
    let streak = 0;

    for (let i = sortedDates.length - 1; i >= 0; i -= 1) {
      const date = sortedDates[i];
      const entry = byDateMap.get(date);
      if (!entry) {
        continue;
      }

      if (entry.total > 0 && entry.total === entry.completed) {
        streak += 1;
      } else {
        break;
      }
    }

    return NextResponse.json({
      dashboard: {
        progressPercent,
        activityByDate,
        topicProgress,
        weeklyMilestones: weekStats,
        streak,
      },
    });
  } catch (error) {
    console.error("GET /api/dashboard failed", error);
    return NextResponse.json(
      {
        error: "Failed to load dashboard.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
