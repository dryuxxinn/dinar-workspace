import type { Metadata } from "next";
import { getCalendarTasks } from "@/features/calendar";
import { CalendarView } from "@/features/calendar/components/calendar-view";

export const metadata: Metadata = {
  title: "Kalender",
};

export default async function CalendarPage() {
  const tasks = await getCalendarTasks();
  return <CalendarView tasks={tasks} />;
}
