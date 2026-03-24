"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { ArrowLeft, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

type FormState = {
  goal: string;
  startDate: string;
  dailyStartTime: string;
  hoursPerDay: number;
  deadline?: string;
  reminderTime: string;
  workingDays: number[];
};

const dayOptions = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
];

const defaultState: FormState = {
  goal: "",
  startDate: format(new Date(), "yyyy-MM-dd"),
  dailyStartTime: "18:00",
  hoursPerDay: 2,
  deadline: "",
  reminderTime: "17:30",
  workingDays: [1, 2, 3, 4, 5],
};

export default function NewTaskPage() {
  const router = useRouter();
  const { isSignedIn } = useAuth();

  const [form, setForm] = useState<FormState>(defaultState);
  const [loading, setLoading] = useState(false);
  const [generationStep, setGenerationStep] = useState("");
  const [generationElapsed, setGenerationElapsed] = useState(0);

  useEffect(() => {
    if (!loading) {
      return;
    }

    const startedAt = Date.now();
    const id = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000);
      setGenerationElapsed(seconds);

      if (seconds < 5) {
        setGenerationStep("Contacting AI provider...");
      } else if (seconds < 12) {
        setGenerationStep("Generating detailed syllabus...");
      } else if (seconds < 22) {
        setGenerationStep("Building day-wise plan...");
      } else {
        setGenerationStep("Finalizing and saving...");
      }
    }, 1000);

    return () => {
      window.clearInterval(id);
    };
  }, [loading]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 130000);

    setLoading(true);
    setGenerationElapsed(0);
    setGenerationStep("Preparing generation request...");

    try {
      const response = await fetch("/api/plan/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || data.error || "Failed to generate plan.");
      }

      toast.success("Plan generated successfully");
      router.push("/");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error && error.name === "AbortError"
          ? "Generation timed out after 130s. The provider is likely busy, please retry."
          : error instanceof Error
            ? error.message
            : "Something went wrong";
      toast.error(message);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
      setGenerationStep("");
      setGenerationElapsed(0);
    }
  };

  if (!isSignedIn) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center justify-center px-4 py-10">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Sign in required</CardTitle>
            <CardDescription>Please sign in to create a new plan.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/">Go back</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-5 px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <Button asChild variant="outline">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back To Dashboard
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create New Task Plan</CardTitle>
          <CardDescription>
            Enter your goal and availability here. This page is dedicated to creating plans.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading && (
            <div className="mb-4 rounded-lg border border-cyan-300 bg-cyan-50 p-3 dark:border-cyan-700 dark:bg-cyan-950/30">
              <div className="flex items-center gap-2 text-sm font-medium text-cyan-800 dark:text-cyan-200">
                <Loader2 className="h-4 w-4 animate-spin" />
                {generationStep || "Generating..."}
              </div>
              <p className="mt-1 text-xs text-cyan-700 dark:text-cyan-300">
                Elapsed: {generationElapsed}s
              </p>
              <div className="mt-2">
                <Progress value={Math.min(90, generationElapsed * 3)} />
              </div>
            </div>
          )}

          <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="goal">Goal</Label>
              <Input
                id="goal"
                placeholder="Prepare Computer Networks in 2 months"
                value={form.goal}
                onChange={(e) => setForm((prev) => ({ ...prev, goal: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((prev) => ({ ...prev, startDate: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dailyStartTime">Daily Start Time</Label>
              <Input
                id="dailyStartTime"
                type="time"
                value={form.dailyStartTime}
                onChange={(e) => setForm((prev) => ({ ...prev, dailyStartTime: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hoursPerDay">Hours Per Day</Label>
              <Input
                id="hoursPerDay"
                type="number"
                min={1}
                max={16}
                step={0.5}
                value={form.hoursPerDay}
                onChange={(e) => setForm((prev) => ({ ...prev, hoursPerDay: Number(e.target.value) }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deadline">Deadline (Optional)</Label>
              <Input
                id="deadline"
                type="date"
                value={form.deadline}
                onChange={(e) => setForm((prev) => ({ ...prev, deadline: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reminderTime">Reminder Time</Label>
              <Input
                id="reminderTime"
                type="time"
                value={form.reminderTime}
                onChange={(e) => setForm((prev) => ({ ...prev, reminderTime: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label>Working Days</Label>
              <div className="flex flex-wrap gap-2">
                {dayOptions.map((day) => {
                  const active = form.workingDays.includes(day.value);
                  return (
                    <Button
                      key={day.value}
                      type="button"
                      variant={active ? "secondary" : "outline"}
                      size="sm"
                      onClick={() => {
                        setForm((prev) => {
                          const already = prev.workingDays.includes(day.value);
                          const workingDays = already
                            ? prev.workingDays.filter((value) => value !== day.value)
                            : [...prev.workingDays, day.value].sort((a, b) => a - b);

                          return {
                            ...prev,
                            workingDays,
                          };
                        });
                      }}
                    >
                      {day.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-2">
              <Button type="submit" disabled={loading || form.workingDays.length === 0}>
                {loading ? "Generating..." : "Generate AI Plan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
