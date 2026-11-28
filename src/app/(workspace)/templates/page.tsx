import type { Metadata } from "next";
import { listBriefTemplates } from "@/features/brief-templates";
import { BriefTemplatesClient } from "@/features/brief-templates/components/brief-templates-client";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Template Brief",
};

export default async function BriefTemplatesPage() {
  const { profile } = await requireAuthenticatedContext();
  const result = await listBriefTemplates();

  return (
    <BriefTemplatesClient
      initialTemplates={result.data}
      isHeadOfMedia={isHeadOfMediaRole(profile.role)}
      migrationPending={result.migrationPending}
    />
  );
}
