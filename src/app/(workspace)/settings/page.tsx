import type { Metadata } from "next";
import Link from "next/link";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { ProfileSettingsForm } from "@/features/auth/components/profile-settings-form";
import { getNotificationPreferences } from "@/features/notifications";
import { NotificationPreferencesForm } from "@/features/notifications/components/notification-preferences-form";
import { getWorkspaceBrandingState } from "@/features/workspace-settings";
import { WorkspaceBrandingForm } from "@/features/workspace-settings/components/workspace-branding-form";
import { WorkspaceVisibilityForm } from "@/features/workspace-settings/components/workspace-visibility-form";

export const metadata: Metadata = {
  title: "Pengaturan",
};

export default async function SettingsPage() {
  const [{ profile }, brandingState] = await Promise.all([
    requireAuthenticatedContext(),
    getWorkspaceBrandingState(),
  ]);

  const isHead = isHeadOfMediaRole(profile.role);
  const notifPrefState = isHead ? await getNotificationPreferences() : null;

  return (
    <div className="space-y-6">
      <ProfileSettingsForm profile={profile} />
      <section className="max-w-2xl rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Keamanan Password
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Perbarui password akun Anda kapan saja tanpa perlu keluar dari sesi workspace.
            </p>
          </div>
          <Link
            href="/reset-password"
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
          >
            Ubah password
          </Link>
        </div>
      </section>
      {isHead && (
        <WorkspaceBrandingForm
          initialBranding={brandingState.branding}
          migrationPending={brandingState.migrationPending}
        />
      )}
      {isHead && (
        <WorkspaceVisibilityForm
          initialEnabled={brandingState.branding.allow_cross_team_task_visibility}
          migrationPending={
            brandingState.migrationPending ||
            brandingState.visibilityMigrationPending
          }
        />
      )}
      {isHead && notifPrefState && (
        <NotificationPreferencesForm
          initialPreferences={notifPrefState.preferences}
          migrationPending={notifPrefState.migrationPending}
          emailProviderConfigured={notifPrefState.emailProviderConfigured}
          userEmail={profile.email}
        />
      )}
    </div>
  );
}
