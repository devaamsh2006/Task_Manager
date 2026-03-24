import { z } from "zod";

export const plannerInputSchema = z.object({
  goal: z.string().min(5),
  startDate: z.string().min(1),
  dailyStartTime: z.string().min(1),
  workingDays: z.array(z.number().int().min(0).max(6)).min(1),
  hoursPerDay: z.number().positive().max(16),
  deadline: z.string().optional(),
  reminderTime: z.string().min(1),
});

export const syllabusItemSchema = z.object({
  topic: z.string().min(1),
  subtopics: z.array(z.string().min(1)).min(1),
});

export const dayPlanSchema = z.object({
  day: z.number().int().positive(),
  date: z.string().min(1),
  topics: z.array(z.string().min(1)).min(1),
  subtopics: z.array(z.string().min(1)).min(1),
  hours: z.number().positive(),
  checkpoint: z.string().min(5),
});

export const weeklyMilestoneSchema = z.object({
  week: z.number().int().positive(),
  goal: z.string().min(1),
});

export const aiOutputSchema = z.object({
  syllabus: z.array(syllabusItemSchema).min(1),
  plan: z.array(dayPlanSchema).min(1),
  weekly_milestones: z.array(weeklyMilestoneSchema).min(1),
});

export type PlannerInput = z.infer<typeof plannerInputSchema>;
export type SyllabusItem = z.infer<typeof syllabusItemSchema>;
export type DayPlan = z.infer<typeof dayPlanSchema>;
export type WeeklyMilestone = z.infer<typeof weeklyMilestoneSchema>;
export type AIOutput = z.infer<typeof aiOutputSchema>;
