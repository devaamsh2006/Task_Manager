import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { updateTaskContent } from "@/lib/plan-store";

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

    const { planId, topics, subtopics, checkpoint, hours } = body as {
      planId: string;
      topics: string[];
      subtopics: string[];
      checkpoint: string;
      hours: number;
    };

    if (!planId || !topics?.length || !subtopics?.length || !checkpoint || !hours) {
      return NextResponse.json({ error: "Invalid task content payload." }, { status: 400 });
    }

    const result = await updateTaskContent(planId, userId, taskId, {
      topics,
      subtopics,
      checkpoint,
      hours,
    });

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
        error: "Failed to update task content.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
