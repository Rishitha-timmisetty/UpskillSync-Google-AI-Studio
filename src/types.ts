export interface CalendarEvent {
  id: string;
  title: string;
  category: "core" | "deadline" | "upskilling";
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationHours: number;
  color: "gray" | "red" | "green";
  description: string;
}

export interface User {
  id: string;
  username: string;
  googleConnected: boolean;
  outlookConnected: boolean;
}

export interface SavedCalendar {
  id: string;
  userId: string;
  name: string;
  targetTrack: string;
  dailyHourBudget: number;
  startDate: string;
  events: CalendarEvent[];
  createdAt: string;
}

export type TrackType = "SDE" | "AI" | "Data Science";

export interface SyncLog {
  status: "success" | "failed" | "error";
  eventName: string;
  apiEndpoint?: string;
  apiResponseId?: string;
  error?: string;
  time?: string;
}
