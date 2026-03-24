import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ArrowLeft, Clock3, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getTaskByIdForUser } from "@/lib/plan-store";

type PageProps = {
  params: Promise<{ taskId: string }>;
  searchParams: Promise<{ planId?: string }>;
};

export default async function TaskDetailPage({ params, searchParams }: PageProps) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/");
  }

  const { taskId } = await params;
  const query = await searchParams;
  const result = await getTaskByIdForUser(taskId, userId, query.planId);

  if (!result) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-4xl items-center justify-center px-4 py-10">
        <Card className="w-full max-w-lg">
          <CardHeader>
            <CardTitle>Task not found</CardTitle>
            <CardDescription>The requested task does not exist for your current plan.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/">Back to dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const { task, goal } = result;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-5 px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <Button asChild variant="outline">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>
        <Badge variant={task.completed ? "success" : "warning"}>
          {task.completed ? "Completed" : "Pending"}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardDescription>{goal}</CardDescription>
          <CardTitle>Task Day {task.day}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge>{task.rescheduledDate || task.date}</Badge>
            <Badge>
              <Clock3 className="mr-1 h-3.5 w-3.5" />
              {task.hours}h
            </Badge>
          </div>

          <section>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Topics</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
              {task.topics.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Subtopics</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
              {task.subtopics.map((subtopic) => (
                <li key={subtopic}>{subtopic}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Checkpoint</h2>
            <p className="mt-2 flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Target className="mt-0.5 h-4 w-4 shrink-0" />
              {task.checkpoint}
            </p>
          </section>
        </CardContent>
      </Card>
    </main>
  );
}
