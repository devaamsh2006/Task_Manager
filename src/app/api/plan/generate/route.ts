import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { plannerInputSchema } from "@/lib/schemas";
import { generateSmartPlan } from "@/lib/ai";
import { createPlan } from "@/lib/plan-store";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = plannerInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const aiResult = await generateSmartPlan(parsed.data);

    const created = await createPlan({
      userId,
      plannerInput: parsed.data,
      syllabus: aiResult.syllabus,
      plan: aiResult.plan,
      weeklyMilestones: aiResult.weekly_milestones,
    });

    return NextResponse.json({
      planId: created._id,
      data: {
        syllabus: created.syllabus,
        plan: created.tasks,
        weekly_milestones: created.weeklyMilestones,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const isProviderCapacityIssue =
      message.toLowerCase().includes("rate-limited") ||
      message.toLowerCase().includes("unavailable") ||
      message.toLowerCase().includes("provider returned error");

    console.error("POST /api/plan/generate failed", error);
    return NextResponse.json(
      {
        error: "Failed to generate plan.",
        detail: message,
      },
      { status: isProviderCapacityIssue ? 503 : 500 }
    );
  }
}
