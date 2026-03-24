import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { addHours } from "date-fns";
import { createCalendarEvents } from "@/lib/calendar";
import { assignCalendarEventIds, getPlanByIdForUser } from "@/lib/plan-store";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { planId } = body as { planId: string };

    const plan = await getPlanByIdForUser(planId, userId);

    if (!plan) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    const tasksToSync = plan.tasks.filter((task) => !task.completed && !task.calendarEventId);

    const eventsPayload = tasksToSync.map((task) => {
      const taskDate = task.rescheduledDate || task.date;
      const startISO = new Date(`${taskDate}T${plan.dailyStartTime}:00`).toISOString();
      const endISO = addHours(new Date(startISO), task.hours).toISOString();

      return {
        title: task.topics.join(", "),
        description: `Checkpoint: ${task.checkpoint}`,
        startDateTimeISO: startISO,
        endDateTimeISO: endISO,
      };
    });

    const createdEvents = await createCalendarEvents(eventsPayload);
    await assignCalendarEventIds(
      planId,
      userId,
      tasksToSync.map((task) => task._id),
      createdEvents.map((item) => item.eventId)
    );

    return NextResponse.json({ success: true, synced: createdEvents.length });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to sync Google Calendar.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
