import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getPlansByUser } from "@/lib/plan-store";

export async function GET() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const plans = await getPlansByUser(userId);

    const summaries = plans.map((plan) => {
      const totalTasks = plan.tasks.length;
      const completedTasks = plan.tasks.filter((task) => task.completed).length;

      return {
        _id: plan._id,
        goal: plan.goal,
        createdAt: plan.createdAt,
        totalTasks,
        completedTasks,
      };
    });

    return NextResponse.json({ plans: summaries });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to fetch plans.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
