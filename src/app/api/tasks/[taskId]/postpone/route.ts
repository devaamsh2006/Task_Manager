import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { postponeTaskAndFollowing } from "@/lib/plan-store";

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

    const { planId, days } = body as { planId: string; days: number };

    const parsedDays = Number(days);

    if (!planId || !Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
      return NextResponse.json({ error: "Invalid postpone payload." }, { status: 400 });
    }

    const result = await postponeTaskAndFollowing(planId, userId, taskId, parsedDays);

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
        error: "Failed to postpone task.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
