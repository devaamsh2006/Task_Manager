import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { deleteCalendarEvent } from "@/lib/calendar";
import { deletePlanByIdForUser, getPlanByIdForUser } from "@/lib/plan-store";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ planId: string }> }
) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { planId } = await params;
    const plan = await getPlanByIdForUser(planId, userId);

    if (!plan) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    const calendarEventIds = plan.tasks
      .map((task) => task.calendarEventId)
      .filter((eventId): eventId is string => Boolean(eventId));

    for (const eventId of calendarEventIds) {
      await deleteCalendarEvent(eventId);
    }

    const result = await deletePlanByIdForUser(planId, userId);

    if (!result.deleted) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, deletedEvents: calendarEventIds.length });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to delete plan.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
