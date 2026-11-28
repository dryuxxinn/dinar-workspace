import type { Metadata } from "next";
import { getTeamWorkload } from "@/features/team";
import { TeamManagerClient } from "@/features/team/components/team-manager-client";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Tim & Beban Kerja",
};

export default async function TeamPage() {
  const [{ profile }, members] = await Promise.all([
    requireAuthenticatedContext(),
    getTeamWorkload(),
  ]);

  return (
    <TeamManagerClient
      members={members}
      currentUserId={profile.id}
      isHeadOfMedia={isHeadOfMediaRole(profile.role)}
    />
  );
}
