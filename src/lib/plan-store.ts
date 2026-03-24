import { randomUUID } from "crypto";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { type PlannerInput } from "@/lib/schemas";

type SyllabusItem = { topic: string; subtopics: string[] };
type WeeklyMilestone = { week: number; goal: string };

type StoredTask = {
  id: string;
  day: number;
  date: string;
  topics: string[];
  subtopics: string[];
  hours: number;
  checkpoint: string;
  completed: boolean;
  completedAt?: string;
  rescheduledDate?: string;
  calendarEventId?: string;
};

type TaskContentUpdate = {
  topics: string[];
  subtopics: string[];
  checkpoint: string;
  hours: number;
};

type PlanRow = {
  id: string;
  clerk_user_id: string;
  goal: string;
  start_date: string;
  daily_start_time: string;
  working_days: number[];
  hours_per_day: number;
  deadline?: string | null;
  reminder_time: string;
  syllabus: SyllabusItem[];
  tasks: StoredTask[];
  weekly_milestones: WeeklyMilestone[];
  created_at: string;
  updated_at: string;
};

export type AppPlan = {
  _id: string;
  goal: string;
  startDate: string;
  dailyStartTime: string;
  workingDays: number[];
  hoursPerDay: number;
  deadline?: string;
  reminderTime: string;
  syllabus: SyllabusItem[];
  tasks: Array<
    Omit<StoredTask, "id" | "completedAt"> & {
      _id: string;
      completedAt?: string;
    }
  >;
  weeklyMilestones: WeeklyMilestone[];
  createdAt: string;
  updatedAt: string;
};

type CreatePlanInput = {
  userId: string;
  plannerInput: PlannerInput;
  syllabus: SyllabusItem[];
  plan: Array<{
    day: number;
    date: string;
    topics: string[];
    subtopics: string[];
    hours: number;
    checkpoint: string;
  }>;
  weeklyMilestones: WeeklyMilestone[];
};

function normalizeSupabaseError(message: string) {
  const lower = message.toLowerCase();

  if (
    lower.includes("relation") &&
    lower.includes("plans") &&
    lower.includes("does not exist")
  ) {
    return "Supabase table 'plans' does not exist. Run supabase/schema.sql in Supabase SQL Editor.";
  }

  if (lower.includes("permission denied") || lower.includes("rls")) {
    return "Supabase permission/RLS error. Use SUPABASE_SERVICE_ROLE_KEY on server API routes.";
  }

  if (lower.includes("invalid api key") || lower.includes("jwt")) {
    return "Supabase credentials are invalid. Verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.";
  }

  return message;
}

function mapRowToPlan(row: PlanRow): AppPlan {
  return {
    _id: row.id,
    goal: row.goal,
    startDate: row.start_date,
    dailyStartTime: row.daily_start_time,
    workingDays: row.working_days,
    hoursPerDay: row.hours_per_day,
    deadline: row.deadline ?? undefined,
    reminderTime: row.reminder_time,
    syllabus: row.syllabus || [],
    tasks: (row.tasks || []).map((task) => ({
      _id: task.id,
      day: task.day,
      date: task.date,
      topics: task.topics,
      subtopics: task.subtopics,
      hours: task.hours,
      checkpoint: task.checkpoint,
      completed: task.completed,
      completedAt: task.completedAt,
      rescheduledDate: task.rescheduledDate,
      calendarEventId: task.calendarEventId,
    })),
    weeklyMilestones: row.weekly_milestones || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createPlan(input: CreatePlanInput) {
  const supabase = getSupabaseAdminClient();

  const tasks: StoredTask[] = input.plan.map((item) => ({
    id: randomUUID(),
    day: item.day,
    date: item.date,
    topics: item.topics,
    subtopics: item.subtopics,
    hours: item.hours,
    checkpoint: item.checkpoint,
    completed: false,
  }));

  const payload = {
    clerk_user_id: input.userId,
    goal: input.plannerInput.goal,
    start_date: input.plannerInput.startDate,
    daily_start_time: input.plannerInput.dailyStartTime,
    working_days: input.plannerInput.workingDays,
    hours_per_day: input.plannerInput.hoursPerDay,
    deadline: input.plannerInput.deadline || null,
    reminder_time: input.plannerInput.reminderTime,
    syllabus: input.syllabus,
    tasks,
    weekly_milestones: input.weeklyMilestones,
  };

  const { data, error } = await supabase
    .from("plans")
    .insert(payload)
    .select("*")
    .single<PlanRow>();

  if (error) {
    throw new Error(normalizeSupabaseError(error.message));
  }

  return mapRowToPlan(data);
}

export async function getLatestPlanByUser(userId: string) {
  const supabase = getSupabaseAdminClient();

  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .eq("clerk_user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<PlanRow>();

  if (error) {
    throw new Error(normalizeSupabaseError(error.message));
  }

  return data ? mapRowToPlan(data) : null;
}

export async function getPlansByUser(userId: string) {
  const supabase = getSupabaseAdminClient();

  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .eq("clerk_user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(normalizeSupabaseError(error.message));
  }

  return (data || []).map((row) => mapRowToPlan(row as PlanRow));
}

export async function getPlanByIdForUser(planId: string, userId: string) {
  const supabase = getSupabaseAdminClient();

  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .eq("id", planId)
    .eq("clerk_user_id", userId)
    .maybeSingle<PlanRow>();

  if (error) {
    throw new Error(normalizeSupabaseError(error.message));
  }

  return data ? mapRowToPlan(data) : null;
}

export async function deletePlanByIdForUser(planId: string, userId: string) {
  const supabase = getSupabaseAdminClient();

  const { count, error } = await supabase
    .from("plans")
    .delete({ count: "exact" })
    .eq("id", planId)
    .eq("clerk_user_id", userId);

  if (error) {
    throw new Error(normalizeSupabaseError(error.message));
  }

  return { deleted: (count || 0) > 0 };
}

async function persistTasks(planId: string, tasks: StoredTask[]) {
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase
    .from("plans")
    .update({
      tasks,
      updated_at: new Date().toISOString(),
    })
    .eq("id", planId);

  if (error) {
    throw new Error(normalizeSupabaseError(error.message));
  }
}

function shiftDateByDays(dateString: string, days: number) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function toggleTaskCompletion(
  planId: string,
  userId: string,
  taskId: string,
  completed: boolean
) {
  const plan = await getPlanByIdForUser(planId, userId);

  if (!plan) {
    return { found: false as const, taskFound: false as const };
  }

  const tasks: StoredTask[] = plan.tasks.map((task) => ({
    id: task._id,
    day: task.day,
    date: task.date,
    topics: task.topics,
    subtopics: task.subtopics,
    hours: task.hours,
    checkpoint: task.checkpoint,
    completed: task.completed,
    completedAt: task.completedAt,
    rescheduledDate: task.rescheduledDate,
    calendarEventId: task.calendarEventId,
  }));

  const index = tasks.findIndex((task) => task.id === taskId);

  if (index === -1) {
    return { found: true as const, taskFound: false as const };
  }

  tasks[index].completed = completed;
  tasks[index].completedAt = completed ? new Date().toISOString() : undefined;

  await persistTasks(planId, tasks);

  return { found: true as const, taskFound: true as const };
}

export async function rescheduleTask(
  planId: string,
  userId: string,
  taskId: string,
  rescheduledDate: string
) {
  const plan = await getPlanByIdForUser(planId, userId);

  if (!plan) {
    return { found: false as const, taskFound: false as const };
  }

  const tasks: StoredTask[] = plan.tasks.map((task) => ({
    id: task._id,
    day: task.day,
    date: task.date,
    topics: task.topics,
    subtopics: task.subtopics,
    hours: task.hours,
    checkpoint: task.checkpoint,
    completed: task.completed,
    completedAt: task.completedAt,
    rescheduledDate: task.rescheduledDate,
    calendarEventId: task.calendarEventId,
  }));

  const index = tasks.findIndex((task) => task.id === taskId);

  if (index === -1) {
    return { found: true as const, taskFound: false as const };
  }

  tasks[index].rescheduledDate = rescheduledDate;

  await persistTasks(planId, tasks);

  return { found: true as const, taskFound: true as const };
}

export async function updateTaskContent(
  planId: string,
  userId: string,
  taskId: string,
  update: TaskContentUpdate
) {
  const plan = await getPlanByIdForUser(planId, userId);

  if (!plan) {
    return { found: false as const, taskFound: false as const };
  }

  const tasks: StoredTask[] = plan.tasks.map((task) => ({
    id: task._id,
    day: task.day,
    date: task.date,
    topics: task.topics,
    subtopics: task.subtopics,
    hours: task.hours,
    checkpoint: task.checkpoint,
    completed: task.completed,
    completedAt: task.completedAt,
    rescheduledDate: task.rescheduledDate,
    calendarEventId: task.calendarEventId,
  }));

  const index = tasks.findIndex((task) => task.id === taskId);

  if (index === -1) {
    return { found: true as const, taskFound: false as const };
  }

  tasks[index].topics = update.topics;
  tasks[index].subtopics = update.subtopics;
  tasks[index].checkpoint = update.checkpoint;
  tasks[index].hours = update.hours;

  await persistTasks(planId, tasks);

  return { found: true as const, taskFound: true as const };
}

export async function postponeTaskAndFollowing(
  planId: string,
  userId: string,
  taskId: string,
  daysToPostpone: number
) {
  const plan = await getPlanByIdForUser(planId, userId);

  if (!plan) {
    return { found: false as const, taskFound: false as const };
  }

  const tasks: StoredTask[] = plan.tasks.map((task) => ({
    id: task._id,
    day: task.day,
    date: task.date,
    topics: task.topics,
    subtopics: task.subtopics,
    hours: task.hours,
    checkpoint: task.checkpoint,
    completed: task.completed,
    completedAt: task.completedAt,
    rescheduledDate: task.rescheduledDate,
    calendarEventId: task.calendarEventId,
  }));

  const index = tasks.findIndex((task) => task.id === taskId);

  if (index === -1) {
    return { found: true as const, taskFound: false as const };
  }

  const targetDay = tasks[index].day;

  for (const task of tasks) {
    if (task.day < targetDay) {
      continue;
    }

    const effectiveDate = task.rescheduledDate || task.date;
    task.rescheduledDate = shiftDateByDays(effectiveDate, daysToPostpone);
  }

  await persistTasks(planId, tasks);

  return { found: true as const, taskFound: true as const };
}

export async function deleteTaskById(planId: string, userId: string, taskId: string) {
  const plan = await getPlanByIdForUser(planId, userId);

  if (!plan) {
    return { found: false as const, taskFound: false as const };
  }

  const tasks: StoredTask[] = plan.tasks.map((task) => ({
    id: task._id,
    day: task.day,
    date: task.date,
    topics: task.topics,
    subtopics: task.subtopics,
    hours: task.hours,
    checkpoint: task.checkpoint,
    completed: task.completed,
    completedAt: task.completedAt,
    rescheduledDate: task.rescheduledDate,
    calendarEventId: task.calendarEventId,
  }));

  const index = tasks.findIndex((task) => task.id === taskId);

  if (index === -1) {
    return { found: true as const, taskFound: false as const };
  }

  const [deletedTask] = tasks.splice(index, 1);

  await persistTasks(planId, tasks);

  return {
    found: true as const,
    taskFound: true as const,
    deletedTaskCalendarEventId: deletedTask.calendarEventId,
  };
}

export async function assignCalendarEventIds(
  planId: string,
  userId: string,
  taskIdsInOrder: string[],
  eventIdsInOrder: string[]
) {
  const plan = await getPlanByIdForUser(planId, userId);

  if (!plan) {
    throw new Error("Plan not found.");
  }

  const idToEventId = new Map<string, string>();
  for (let i = 0; i < taskIdsInOrder.length; i += 1) {
    const taskId = taskIdsInOrder[i];
    const eventId = eventIdsInOrder[i];
    if (taskId && eventId) {
      idToEventId.set(taskId, eventId);
    }
  }

  const tasks: StoredTask[] = plan.tasks.map((task) => ({
    id: task._id,
    day: task.day,
    date: task.date,
    topics: task.topics,
    subtopics: task.subtopics,
    hours: task.hours,
    checkpoint: task.checkpoint,
    completed: task.completed,
    completedAt: task.completedAt,
    rescheduledDate: task.rescheduledDate,
    calendarEventId: idToEventId.get(task._id) || task.calendarEventId,
  }));

  await persistTasks(planId, tasks);
}

export async function getTaskByIdForUser(taskId: string, userId: string, planId?: string) {
  const plan = planId
    ? await getPlanByIdForUser(planId, userId)
    : await getLatestPlanByUser(userId);

  if (!plan) {
    return null;
  }

  const task = plan.tasks.find((item) => item._id === taskId);

  if (!task) {
    return null;
  }

  return {
    planId: plan._id,
    goal: plan.goal,
    startDate: plan.startDate,
    dailyStartTime: plan.dailyStartTime,
    task,
  };
}
