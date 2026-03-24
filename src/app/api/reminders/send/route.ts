import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getPlanByIdForUser } from "@/lib/plan-store";
import { sendReminderEmail } from "@/lib/email";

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

    const user = await currentUser();
    const email = user?.emailAddresses?.[0]?.emailAddress;

    if (!email) {
      return NextResponse.json({ error: "No user email found in Clerk." }, { status: 400 });
    }

    const today = new Date().toISOString().slice(0, 10);

    const pending = plan.tasks.filter(
      (task) => !task.completed && (task.rescheduledDate || task.date) === today
    );

    const html = `
      <h2>AI Smart Task Planner Reminder</h2>
      <p>You have ${pending.length} pending task(s) for today.</p>
      <ul>
        ${pending
          .map(
            (task) =>
              `<li><strong>${task.topics.join(", ")}</strong> - ${task.hours}h - ${task.checkpoint}</li>`
          )
          .join("")}
      </ul>
    `;

    await sendReminderEmail({
      to: email,
      subject: "Your daily plan reminder",
      html,
    });

    return NextResponse.json({ success: true, sent: pending.length });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to send reminder email.",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
