import type { Metadata } from "next";
import { requireAuthenticatedContext } from "@/lib/permissions/permissions";
import { ProfileSettingsForm } from "@/features/auth/components/profile-settings-form";

export const metadata: Metadata = {
  title: "Pengaturan",
};

export default async function SettingsPage() {
  const { profile } = await requireAuthenticatedContext();
  return <ProfileSettingsForm profile={profile} />;
}
