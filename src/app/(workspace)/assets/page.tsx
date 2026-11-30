import type { Metadata } from "next";
import { listWorkspaceAssets } from "@/features/assets";
import { AssetsManagerClient } from "@/features/assets/components/assets-manager-client";
import { listActiveProjectOptions } from "@/features/projects";
import {
  isHeadOfMediaRole,
  isMarketingRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Asset",
};

export default async function AssetsPage() {
  const [{ userId, profile }, assetsRes, projectOptions] = await Promise.all([
    requireAuthenticatedContext(),
    listWorkspaceAssets({ page: "1", limit: "100" }),
    listActiveProjectOptions(),
  ]);

  const isHead = isHeadOfMediaRole(profile.role);
  const canManageAssets = !isMarketingRole(profile.role);

  return (
    <AssetsManagerClient
      initialAssets={assetsRes.data}
      projects={projectOptions}
      currentUserId={userId}
      isHeadOfMedia={isHead}
      canManageAssets={canManageAssets}
      migrationPending={assetsRes.migrationPending}
    />
  );
}
