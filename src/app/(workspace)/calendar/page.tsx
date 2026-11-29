import { redirect } from "next/navigation";

export default function CalendarRedirectPage() {
  redirect("/timeline?view=calendar");
}
