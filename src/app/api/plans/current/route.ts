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
      return NextResponse.json({ plan: null });
    }

    return NextResponse.json({ plan });
  } catch (error) {
    console.error("GET /api/plans/current failed", error);
    return NextResponse.json(
      {
        error: "Failed to fetch plan.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
