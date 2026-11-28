import { z } from "zod";
import { uuidSchema } from "@/lib/validations/common";

export const DEPENDENCY_TYPES = [
  "finish_to_start",
  "start_to_start",
] as const;

export const DEPENDENCY_TYPE_LABELS: Record<
  (typeof DEPENDENCY_TYPES)[number],
  string
> = {
  finish_to_start: "Selesai sebelum mulai (Finish to Start)",
  start_to_start: "Mulai bersamaan (Start to Start)",
};

export const createDependencySchema = z
  .object({
    task_id: uuidSchema,
    depends_on_task_id: uuidSchema,
    dependency_type: z.enum(DEPENDENCY_TYPES).default("finish_to_start"),
  })
  .refine((data) => data.task_id !== data.depends_on_task_id, {
    message: "Tugas tidak dapat bergantung pada dirinya sendiri.",
    path: ["depends_on_task_id"],
  });

export type CreateDependencyInput = z.infer<typeof createDependencySchema>;

/**
 * Pure graph cycle detector: returns true if adding edge (taskId -> dependsOnId)
 * creates a cycle in the existing dependency list.
 */
export function wouldCreateDependencyCycle(
  existing: ReadonlyArray<{ task_id: string; depends_on_task_id: string }>,
  taskId: string,
  dependsOnId: string
): boolean {
  if (taskId === dependsOnId) return true;

  const adjacency = new Map<string, string[]>();
  for (const edge of existing) {
    const list = adjacency.get(edge.task_id) ?? [];
    list.push(edge.depends_on_task_id);
    adjacency.set(edge.task_id, list);
  }

  const visited = new Set<string>();
  const stack: string[] = [dependsOnId];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const nextNodes = adjacency.get(current) ?? [];
    for (const next of nextNodes) {
      if (!visited.has(next)) {
        stack.push(next);
      }
    }
  }

  return false;
}
