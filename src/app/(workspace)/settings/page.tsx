import type { Metadata } from "next";
import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { ProfileSettingsForm } from "@/features/auth/components/profile-settings-form";
import { getNotificationPreferences } from "@/features/notifications";
import { NotificationPreferencesForm } from "@/features/notifications/components/notification-preferences-form";

export const metadata: Metadata = {
  title: "Pengaturan",
};

export default async function SettingsPage() {
  const [{ profile }, notifPrefState] = await Promise.all([
    requireAuthenticatedContext(),
    getNotificationPreferences(),
  ]);

  return (
    <div className="space-y-6">
      <ProfileSettingsForm profile={profile} />
      <NotificationPreferencesForm
        initialPreferences={notifPrefState.preferences}
        migrationPending={notifPrefState.migrationPending}
        emailProviderConfigured={notifPrefState.emailProviderConfigured}
        userEmail={profile.email}
      />
    </div>
  );
}
