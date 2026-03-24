"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Flame,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
} from "recharts";
import { ThemeToggle } from "@/components/theme-toggle";
import ElectricBorder from "@/components/ElectricBorder";
import LineWaves from "@/components/LineWaves";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { type DashboardResponse, type PlanResponse } from "@/types/planner";

type PlanSummary = {
  _id: string;
  goal: string;
  createdAt: string;
  totalTasks: number;
  completedTasks: number;
};

type TaskEditState = {
  topics: string;
  subtopics: string;
  checkpoint: string;
  hours: string;
};

export function PlannerApp() {
  const { isSignedIn } = useAuth();
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [planHistory, setPlanHistory] = useState<PlanSummary[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [taskEdits, setTaskEdits] = useState<Record<string, TaskEditState>>({});
  const [postponeDaysByTask, setPostponeDaysByTask] = useState<Record<string, string>>({});

  const completionText = useMemo(() => {
    if (!dashboard) {
      return "0% complete";
    }
    return `${dashboard.progressPercent}% complete`;
  }, [dashboard]);

  const getErrorMessage = useCallback(async (response: Response, fallback: string) => {
    try {
      const payload = await response.json();
      return payload?.detail || payload?.error || fallback;
    } catch {
      return fallback;
    }
  }, []);

  const refreshData = useCallback(async (overridePlanId?: string) => {
    const plansRes = await fetch("/api/plans");

    if (!plansRes.ok) {
      const message = await getErrorMessage(plansRes, "Could not load plan history.");
      toast.error(message);
      return;
    }

    const plansPayload = await plansRes.json();
    const plans = (plansPayload.plans || []) as PlanSummary[];
    setPlanHistory(plans);

    if (!plans.length) {
      setPlan(null);
      setDashboard(null);
      setSelectedPlanId(null);
      return;
    }

    const requestedPlanId = overridePlanId || selectedPlanId;
    const activePlanId =
      requestedPlanId && plans.some((item) => item._id === requestedPlanId)
        ? requestedPlanId
        : plans[0]._id;

    if (activePlanId !== selectedPlanId) {
      setSelectedPlanId(activePlanId);
    }

    const query = activePlanId ? `?planId=${activePlanId}` : "";
    const [planRes, dashboardRes] = await Promise.all([
      fetch(`/api/plans/current${query}`),
      fetch(`/api/dashboard${query}`),
    ]);

    if (!planRes.ok) {
      const message = await getErrorMessage(planRes, "Could not load current plan.");
      toast.error(message);
    } else {
      const data = await planRes.json();
      setPlan(data.plan || null);
    }

    if (!dashboardRes.ok) {
      const message = await getErrorMessage(dashboardRes, "Could not load dashboard.");
      toast.error(message);
    } else {
      const data = await dashboardRes.json();
      setDashboard(data.dashboard || null);
    }
  }, [getErrorMessage, selectedPlanId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshData();
  }, [refreshData]);

  const toggleTask = async (taskId: string, completed: boolean) => {
    if (!plan) {
      return;
    }

    const response = await fetch(`/api/tasks/${taskId}/toggle`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: plan._id, completed }),
    });

    if (!response.ok) {
      toast.error("Could not update task.");
      return;
    }

    await refreshData();
  };

  const rescheduleTask = async (taskId: string, rescheduledDate: string) => {
    if (!plan) {
      return;
    }

    const response = await fetch(`/api/tasks/${taskId}/reschedule`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: plan._id, rescheduledDate }),
    });

    if (!response.ok) {
      toast.error("Could not reschedule task.");
      return;
    }

    toast.success("Task rescheduled");
    await refreshData();
  };

  const sendReminder = async () => {
    if (!plan) {
      return;
    }

    const response = await fetch("/api/reminders/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: plan._id }),
    });

    const data = await response.json();

    if (!response.ok) {
      toast.error(data.error || "Reminder failed");
      return;
    }

    toast.success("Reminder email sent");
  };

  const syncCalendar = async () => {
    if (!plan) {
      return;
    }

    const response = await fetch("/api/calendar/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: plan._id }),
    });

    const data = await response.json();

    if (!response.ok) {
      toast.error(data.error || "Calendar sync failed");
      return;
    }

    toast.success(`Synced ${data.synced} task(s) to Google Calendar`);
  };

  const catchUpSuggestion = useMemo(() => {
    if (!plan) {
      return null;
    }

    const overdue = plan.tasks.filter((task) => {
      const targetDate = task.rescheduledDate || task.date;
      return !task.completed && targetDate < format(new Date(), "yyyy-MM-dd");
    });

    if (!overdue.length) {
      return null;
    }

    return `You are behind by ${overdue.length} task(s). Add 1 extra hour for the next ${Math.ceil(
      overdue.length / 2
    )} study sessions.`;
  }, [plan]);

  const onSelectPlan = async (planId: string) => {
    await refreshData(planId);
  };

  const getEffectiveDate = (date: string, rescheduledDate?: string) => rescheduledDate || date;

  const todayIso = format(new Date(), "yyyy-MM-dd");

  const highlightedTask = useMemo(() => {
    if (!plan) {
      return null;
    }

    const todayPending = plan.tasks.find(
      (task) => !task.completed && getEffectiveDate(task.date, task.rescheduledDate) === todayIso
    );

    if (todayPending) {
      return todayPending;
    }

    const sortedPending = [...plan.tasks]
      .filter((task) => !task.completed)
      .sort((a, b) => getEffectiveDate(a.date, a.rescheduledDate).localeCompare(getEffectiveDate(b.date, b.rescheduledDate)));

    return sortedPending[0] || null;
  }, [plan, todayIso]);

  const postponeTask = async (taskId: string, days: number) => {
    if (!plan) {
      return;
    }

    if (!Number.isInteger(days) || days < 1) {
      toast.error("Please enter a valid number of days.");
      return;
    }

    const response = await fetch(`/api/tasks/${taskId}/postpone`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: plan._id, days }),
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      toast.error(payload.error || payload.detail || "Could not postpone tasks.");
      return;
    }

    toast.success(`Task and following tasks postponed by ${days} day(s).`);
    await refreshData(plan._id);
  };

  const deleteTask = async (taskId: string) => {
    if (!plan) {
      return;
    }

    const confirmed = window.confirm(
      "Delete this task? Its Google Calendar reminder/event will also be removed."
    );

    if (!confirmed) {
      return;
    }

    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: plan._id }),
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      toast.error(payload.error || payload.detail || "Failed to delete task.");
      return;
    }

    toast.success("Task deleted and calendar reminder removed.");
    await refreshData(plan._id);
  };

  const setPostponeDays = (taskId: string, value: string) => {
    setPostponeDaysByTask((prev) => ({
      ...prev,
      [taskId]: value,
    }));
  };

  const deletePlan = async () => {
    if (!plan) {
      return;
    }

    const confirmed = window.confirm(
      "Delete this full plan? All associated Google Calendar reminders/events will also be deleted."
    );

    if (!confirmed) {
      return;
    }

    const response = await fetch(`/api/plans/${plan._id}`, {
      method: "DELETE",
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      toast.error(payload.error || payload.detail || "Failed to delete plan.");
      return;
    }

    toast.success("Plan deleted successfully.");
    await refreshData();
  };

  const deletePlanById = async (planId: string) => {
    const confirmed = window.confirm(
      "Delete this plan? All associated Google Calendar reminders/events will also be deleted."
    );

    if (!confirmed) {
      return;
    }

    const response = await fetch(`/api/plans/${planId}`, {
      method: "DELETE",
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      toast.error(payload.error || payload.detail || "Failed to delete plan.");
      return;
    }

    toast.success("Plan deleted successfully.");
    await refreshData();
  };

  const getTaskEdit = (task: PlanResponse["tasks"][number]) => {
    return (
      taskEdits[task._id] || {
        topics: task.topics.join(", "),
        subtopics: task.subtopics.join(", "),
        checkpoint: task.checkpoint,
        hours: String(task.hours),
      }
    );
  };

  const updateTaskEdit = (taskId: string, patch: Partial<TaskEditState>) => {
    setTaskEdits((prev) => ({
      ...prev,
      [taskId]: {
        ...(prev[taskId] || { topics: "", subtopics: "", checkpoint: "", hours: "" }),
        ...patch,
      },
    }));
  };

  const saveTaskEdit = async (task: PlanResponse["tasks"][number]) => {
    if (!plan) {
      return;
    }

    const edit = getTaskEdit(task);
    const topics = edit.topics
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const subtopics = edit.subtopics
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const checkpoint = edit.checkpoint.trim();
    const hours = Number(edit.hours);

    if (!topics.length || !subtopics.length || !checkpoint || !hours) {
      toast.error("Please provide valid topics, subtopics, checkpoint, and hours.");
      return;
    }

    const response = await fetch(`/api/tasks/${task._id}/content`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        planId: plan._id,
        topics,
        subtopics,
        checkpoint,
        hours,
      }),
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      toast.error(payload.error || payload.detail || "Failed to update task content.");
      return;
    }

    toast.success("Task content updated.");
    await refreshData(plan._id);
  };

  return (
    <div className="relative min-h-screen bg-[radial-gradient(circle_at_20%_20%,rgba(14,165,233,0.2),transparent_40%),radial-gradient(circle_at_80%_0%,rgba(245,158,11,0.2),transparent_35%),linear-gradient(180deg,#ecfeff_0%,#dbeafe_100%)] px-4 py-8 dark:bg-[radial-gradient(circle_at_20%_20%,rgba(14,165,233,0.18),transparent_40%),radial-gradient(circle_at_80%_0%,rgba(245,158,11,0.14),transparent_35%),linear-gradient(180deg,#020617_0%,#0f172a_100%)] sm:px-8">
      <div className="pointer-events-none fixed inset-0 z-0 opacity-50 dark:opacity-35">
        <LineWaves
          speed={0.25}
          innerLineCount={34}
          outerLineCount={42}
          warpIntensity={0.72}
          rotation={-42}
          edgeFadeWidth={0.1}
          colorCycleSpeed={0.55}
          brightness={0.45}
          color1="#22d3ee"
          color2="#38bdf8"
          color3="#fde68a"
          enableMouseInteraction={false}
          mouseInfluence={0.7}
        />
      </div>
      <div className="pointer-events-none fixed inset-0 z-1 bg-white/20 backdrop-blur-[2px] dark:bg-slate-950/20" />

      <div className="relative z-10 mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              AI Smart Task Planner
            </h1>
            <p className="text-slate-700 dark:text-slate-300">
              Plan, track, and finish long goals with AI-powered day-wise execution.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {isSignedIn ? (
              <UserButton />
            ) : (
              <SignInButton>
                <Button>Sign in</Button>
              </SignInButton>
            )}
          </div>
        </header>

        {!isSignedIn && (
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-slate-700 dark:text-slate-200">
                Sign in to generate and save your personalized study planner.
              </p>
            </CardContent>
          </Card>
        )}

        {isSignedIn && (
          <>
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <Card>
              <CardHeader>
                <CardTitle>Create a New Plan</CardTitle>
                <CardDescription>
                  Plan creation is now available on a dedicated page.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild>
                  <Link href="/tasks/new">Go To New Task Page</Link>
                </Button>
              </CardContent>
            </Card>
          </motion.section>

          {planHistory.length > 0 && (
            <ElectricBorder color="#0ea5e9" speed={0.7} chaos={0.08} borderRadius={16}>
            <Card>
              <CardHeader>
                <CardTitle>Plan History</CardTitle>
                <CardDescription>Switch between old and new plans without losing tasks.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {planHistory.map((item) => {
                  const active = item._id === selectedPlanId;
                  const percent = item.totalTasks
                    ? Math.round((item.completedTasks / item.totalTasks) * 100)
                    : 0;

                  return (
                    <div key={item._id} className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant={active ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => void onSelectPlan(item._id)}
                      >
                        {item.goal.slice(0, 28)}{item.goal.length > 28 ? "..." : ""} ({percent}%)
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:text-red-700"
                        onClick={() => void deletePlanById(item._id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
            </ElectricBorder>
          )}

          {plan && (
            <>
              {highlightedTask && (
                <ElectricBorder color="#22c55e" speed={0.8} chaos={0.1} borderRadius={16}>
                <Card className="border-cyan-300 dark:border-cyan-700">
                  <CardHeader>
                    <CardTitle>Daily Focus Task</CardTitle>
                    <CardDescription>
                      {getEffectiveDate(highlightedTask.date, highlightedTask.rescheduledDate) === todayIso
                        ? "This is today\'s primary task."
                        : "No pending task due today. This is your next pending task."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Badge>Day {highlightedTask.day}</Badge>
                      <Badge>{getEffectiveDate(highlightedTask.date, highlightedTask.rescheduledDate)}</Badge>
                      <Badge>{highlightedTask.hours}h</Badge>
                    </div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {highlightedTask.topics.join(", ")}
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      Subtopics: {highlightedTask.subtopics.join(", ")}
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      Checkpoint: {highlightedTask.checkpoint}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => void toggleTask(highlightedTask._id, true)}
                        disabled={highlightedTask.completed}
                      >
                        Mark Complete
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => void postponeTask(highlightedTask._id, 1)}>
                        Shift +1 Day
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => void postponeTask(highlightedTask._id, 2)}>
                        Shift +2 Days
                      </Button>
                    </div>
                  </CardContent>
                </Card>
                </ElectricBorder>
              )}

              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.08 }}
                className="grid gap-4 md:grid-cols-4"
              >
                <Card>
                  <CardHeader>
                    <CardDescription>Progress</CardDescription>
                    <CardTitle>{completionText}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Progress value={dashboard?.progressPercent || 0} />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardDescription>Streak</CardDescription>
                    <CardTitle className="flex items-center gap-1">
                      <Flame className="h-4 w-4 text-amber-500" />
                      {dashboard?.streak || 0} days
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader>
                    <CardDescription>Goal</CardDescription>
                    <CardTitle className="line-clamp-2 text-base">{plan.goal}</CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader>
                    <CardDescription>Actions</CardDescription>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={sendReminder}>
                        <Send className="h-4 w-4" /> Reminder
                      </Button>
                      <Button size="sm" variant="outline" onClick={syncCalendar}>
                        <CalendarDays className="h-4 w-4" /> Calendar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 hover:text-red-700"
                        onClick={() => void deletePlan()}
                      >
                        <Trash2 className="h-4 w-4" /> Delete Plan
                      </Button>
                    </div>
                  </CardHeader>
                </Card>
              </motion.section>

              {catchUpSuggestion && (
                <Card className="border-amber-300 dark:border-amber-700">
                  <CardContent className="pt-5 text-sm text-amber-800 dark:text-amber-200">
                    {catchUpSuggestion}
                  </CardContent>
                </Card>
              )}

              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.12 }}
                className="grid gap-4 lg:grid-cols-2"
              >
                <Card>
                  <CardHeader>
                    <CardTitle>Daily Progress Trend</CardTitle>
                    <CardDescription>Calendar-style study completion signal</CardDescription>
                  </CardHeader>
                  <CardContent className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dashboard?.activityByDate || []}>
                        <defs>
                          <linearGradient id="progressGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.7} />
                            <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="completed"
                          stroke="#06b6d4"
                          fill="url(#progressGradient)"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Topic-Wise Progress</CardTitle>
                    <CardDescription>Understand weak and strong areas quickly</CardDescription>
                  </CardHeader>
                  <CardContent className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard?.topicProgress || []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="topic" hide />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="completed" fill="#10b981" />
                        <Bar dataKey="total" fill="#f59e0b" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.16 }}
                className="grid gap-4 lg:grid-cols-3"
              >
                <ElectricBorder
                  color="#f59e0b"
                  speed={0.75}
                  chaos={0.08}
                  borderRadius={16}
                  className="lg:col-span-1"
                >
                <Card className="flex h-170 flex-col text-left lg:col-span-1">
                  <CardHeader>
                    <CardTitle>Syllabus</CardTitle>
                    <CardDescription>Generated complete coverage</CardDescription>
                  </CardHeader>
                  <CardContent className="minimal-scrollbar flex-1 space-y-3 overflow-y-auto pr-1 text-left">
                    {plan.syllabus.map((item) => (
                      <div key={item.topic} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                        <p className="font-semibold">{item.topic}</p>
                        <ul className="mt-1 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                          {item.subtopics.map((sub) => (
                            <li key={sub}>• {sub}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </CardContent>
                </Card>
                </ElectricBorder>

                <ElectricBorder
                  color="#0ea5e9"
                  speed={0.75}
                  chaos={0.08}
                  borderRadius={16}
                  className="lg:col-span-2"
                >
                <Card className="flex h-170 flex-col text-left lg:col-span-2">
                  <CardHeader>
                    <CardTitle>Day-Wise Tasks</CardTitle>
                    <CardDescription>Track completion, reschedule, and checkpoints</CardDescription>
                  </CardHeader>
                  <CardContent className="minimal-scrollbar flex-1 space-y-3 overflow-y-auto pr-1 text-left">
                    {plan.tasks.map((task) => (
                      (() => {
                        const edit = getTaskEdit(task);
                        const postponeInput = postponeDaysByTask[task._id] || "1";
                        return (
                      <div
                        key={task._id}
                        className="grid gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800 md:grid-cols-[auto,1fr]"
                      >
                        <div className="pt-1">
                          <Checkbox
                            checked={task.completed}
                            onCheckedChange={(checked) => void toggleTask(task._id, Boolean(checked))}
                          />
                        </div>
                        <div>
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <Badge variant={task.completed ? "success" : "warning"}>
                              Day {task.day}
                            </Badge>
                            <Badge>{task.rescheduledDate || task.date}</Badge>
                          </div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {task.topics.join(", ")}
                          </p>
                          <div className="mt-2 space-y-2">
                            <Input
                              value={edit.topics}
                              onChange={(e) => updateTaskEdit(task._id, { topics: e.target.value })}
                              placeholder="Edit topics (comma separated)"
                            />
                            <Input
                              value={edit.subtopics}
                              onChange={(e) => updateTaskEdit(task._id, { subtopics: e.target.value })}
                              placeholder="Edit subtopics (comma separated)"
                            />
                            <Input
                              value={edit.checkpoint}
                              onChange={(e) => updateTaskEdit(task._id, { checkpoint: e.target.value })}
                              placeholder="Edit checkpoint"
                            />
                            <Input
                              type="number"
                              min={0.5}
                              step={0.5}
                              value={edit.hours}
                              onChange={(e) => updateTaskEdit(task._id, { hours: e.target.value })}
                              placeholder="Hours"
                            />
                            <Button size="sm" variant="outline" onClick={() => void saveTaskEdit(task)}>
                              Save Content
                            </Button>
                          </div>
                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                            <Clock3 className="h-3.5 w-3.5" /> {task.hours}h
                          </p>
                        </div>
                        <div className="flex flex-wrap items-end gap-2 md:col-span-2">
                          <div className="w-20 min-w-20">
                            <Input
                              type="number"
                              min={1}
                              step={1}
                              value={postponeInput}
                              onChange={(e) => setPostponeDays(task._id, e.target.value)}
                              placeholder="Days"
                            />
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void postponeTask(task._id, Number(postponeInput))}
                          >
                            Add Days
                          </Button>
                          <div className="w-full sm:w-auto sm:min-w-44">
                            <Input
                              type="date"
                              onChange={(e) => void rescheduleTask(task._id, e.target.value)}
                            />
                          </div>
                          <Button asChild variant="ghost" size="sm">
                            <Link href={`/tasks/${task._id}?planId=${plan._id}`}>Open task</Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="text-red-600 hover:text-red-700"
                            onClick={() => void deleteTask(task._id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="icon" onClick={() => void refreshData()}>
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                        );
                      })()
                    ))}
                  </CardContent>
                </Card>
                </ElectricBorder>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.2 }}
              >
                <ElectricBorder color="#14b8a6" speed={0.7} chaos={0.08} borderRadius={16}>
                <Card>
                  <CardHeader>
                    <CardTitle>Weekly Milestones</CardTitle>
                    <CardDescription>
                      Keep momentum with measurable weekly outcomes
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3 md:grid-cols-2">
                    {(dashboard?.weeklyMilestones || []).map((item) => (
                      <div
                        key={item.week}
                        className="flex items-start justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                      >
                        <div>
                          <p className="font-semibold">Week {item.week}</p>
                          <p className="text-sm text-slate-700 dark:text-slate-300">{item.goal}</p>
                        </div>
                        {item.achieved ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Clock3 className="h-5 w-5 text-amber-500" />
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
                </ElectricBorder>
              </motion.section>
            </>
          )}
          </>
        )}
      </div>
    </div>
  );
}
