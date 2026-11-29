import type { Metadata } from "next";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { ProfileSettingsForm } from "@/features/auth/components/profile-settings-form";
import { getNotificationPreferences } from "@/features/notifications";
import { NotificationPreferencesForm } from "@/features/notifications/components/notification-preferences-form";
import { getWorkspaceBrandingState } from "@/features/workspace-settings";
import { WorkspaceBrandingForm } from "@/features/workspace-settings/components/workspace-branding-form";

export const metadata: Metadata = {
  title: "Pengaturan",
};

export default async function SettingsPage() {
  const [{ profile }, notifPrefState, brandingState] = await Promise.all([
    requireAuthenticatedContext(),
    getNotificationPreferences(),
    getWorkspaceBrandingState(),
  ]);

  const isHead = isHeadOfMediaRole(profile.role);

  return (
    <div className="space-y-6">
      <ProfileSettingsForm profile={profile} />
      {isHead && (
        <WorkspaceBrandingForm
          initialBranding={brandingState.branding}
          migrationPending={brandingState.migrationPending}
        />
      )}
      <NotificationPreferencesForm
        initialPreferences={notifPrefState.preferences}
        migrationPending={notifPrefState.migrationPending}
        emailProviderConfigured={notifPrefState.emailProviderConfigured}
        userEmail={profile.email}
      />
    </div>
  );
}
