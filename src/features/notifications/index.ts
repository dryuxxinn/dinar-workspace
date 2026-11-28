export {
  listNotificationsQuerySchema,
  updateNotificationPreferencesSchema,
  type ListNotificationsQuery,
  type UpdateNotificationPreferencesInput,
} from "./schemas/notification.schema";

export {
  DEFAULT_NOTIFICATION_PREFERENCES,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getNotificationPreferences,
  updateNotificationPreferences,
  runDeadlineRemindersJob,
  sendTestNotificationEmail,
} from "./services/notification.service";
