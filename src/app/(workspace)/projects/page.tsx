import type { Metadata } from "next";
import { listProjects } from "@/features/projects";
import { ProjectsManager } from "@/features/projects/components/projects-manager";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";

export const metadata: Metadata = {
  title: "Proyek & Campaign",
};

export default async function ProjectsPage() {
  const { profile } = await requireAuthenticatedContext();
  const result = await listProjects({ page: "1", limit: "100" });

  return (
    <ProjectsManager
      initialProjects={result.data}
      isHeadOfMedia={isHeadOfMediaRole(profile.role)}
    />
  );
}
