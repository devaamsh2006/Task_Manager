import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { deleteCalendarEvent } from "@/lib/calendar";
import { deleteTaskById, getTaskByIdForUser } from "@/lib/plan-store";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { taskId } = await params;
    const body = await req.json();
    const { planId } = body as { planId: string };

    if (!planId) {
      return NextResponse.json({ error: "Plan ID is required." }, { status: 400 });
    }

    const taskRecord = await getTaskByIdForUser(taskId, userId, planId);

    if (!taskRecord) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    if (taskRecord.task.calendarEventId) {
      await deleteCalendarEvent(taskRecord.task.calendarEventId);
    }

    const result = await deleteTaskById(planId, userId, taskId);

    if (!result.found) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    if (!result.taskFound) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to delete task.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
