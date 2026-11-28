import type { Metadata } from "next";
import { listNotifications } from "@/features/notifications";
import { NotificationsClient } from "@/features/notifications/components/notifications-client";

export const metadata: Metadata = {
  title: "Notifikasi",
};

export default async function NotificationsPage() {
  const result = await listNotifications({ page: "1", limit: "100" });
  return <NotificationsClient initialNotifications={result.data} />;
}
