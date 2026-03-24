import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { toggleTaskCompletion } from "@/lib/plan-store";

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
    const { planId, completed } = body as { planId: string; completed: boolean };

    const result = await toggleTaskCompletion(planId, userId, taskId, completed);

    if (!result.found) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    if (!result.taskFound) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to update task." }, { status: 500 });
  }
}
