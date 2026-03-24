export type PlannerTask = {
  _id: string;
  day: number;
  date: string;
  topics: string[];
  subtopics: string[];
  hours: number;
  checkpoint: string;
  completed: boolean;
  rescheduledDate?: string;
};

export type PlanResponse = {
  _id: string;
  goal: string;
  syllabus: Array<{ topic: string; subtopics: string[] }>;
  tasks: PlannerTask[];
  weeklyMilestones: Array<{ week: number; goal: string }>;
};

export type DashboardResponse = {
  progressPercent: number;
  activityByDate: Array<{ date: string; completed: number; total: number }>;
  topicProgress: Array<{
    topic: string;
    completed: number;
    total: number;
    progress: number;
  }>;
  weeklyMilestones: Array<{ week: number; goal: string; achieved: boolean }>;
  streak: number;
};
