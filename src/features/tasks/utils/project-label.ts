export const REQUEST_PROJECT_OPTION_VALUE = "__request__";

/**
 * Formats the displayed project label for a production task:
 * - Official project: project name
 * - Request task with manual origin label: "Request · <label>"
 * - Request task without origin label: "Request"
 */
export function formatTaskProjectLabel(
  projectName?: string | null,
  customProjectLabel?: string | null
): string {
  const cleanProject = projectName?.trim();
  if (cleanProject) {
    return cleanProject;
  }

  const cleanCustom = customProjectLabel?.trim();
  if (cleanCustom) {
    return `Request · ${cleanCustom}`;
  }

  return "Request";
}

export function isRequestTask(task: { project_id?: string | null }): boolean {
  return !task.project_id;
}
