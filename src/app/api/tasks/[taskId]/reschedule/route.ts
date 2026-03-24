import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { rescheduleTask } from "@/lib/plan-store";

export async function PATCH(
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
    const { planId, rescheduledDate } = body as {
      planId: string;
      rescheduledDate: string;
    };

    const result = await rescheduleTask(planId, userId, taskId, rescheduledDate);

    if (!result.found) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    if (!result.taskFound) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to reschedule task." }, { status: 500 });
  }
}
