import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
  const { supabase, profile } = await requireAuthenticatedContext();
  const isHead = isHeadOfMediaRole(profile.role);

  if (!isHead) {
    redirect("/dashboard");
  }

  const [result, projectsRes, creativesRes] = await Promise.all([
    listBriefTemplates(),
    supabase
      .from("projects")
      .select("id, name")
      .is("archived_at", null)
      .order("name", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  return (
    <BriefTemplatesClient
      initialTemplates={result.data}
      projects={projectsRes.data ?? []}
      creatives={creativesRes.data ?? []}
      isHeadOfMedia={isHead}
      migrationPending={result.migrationPending}
    />
  );
}
