import {
  assertCanWriteWorkspace,
  assertHeadOfMedia,
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import {
  notifyUserByEmailIfEnabled,
  notifyUsersByEmailIfEnabled,
  scheduleEmailDispatch,
} from "@/lib/notifications/email-notifier";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils/format";
import { buildPagination, uuidSchema } from "@/lib/validations/common";
import { recordActivityLog } from "@/features/activity-logs";
import { formatTaskProjectLabel } from "@/features/tasks/utils/project-label";
import { sortTasksForUser } from "@/features/tasks/utils/task-sort";
import {
  addResourceSchema,
  assignMembersSchema,
  createChecklistSchema,
  createTaskSchema,
  listTasksQuerySchema,
  setPrimaryAssigneeSchema,
  updateChecklistSchema,
  updateResourceSchema,
  updateTaskSchema,
} from "@/features/tasks/schemas/task.schema";
import { isMissingRelationError } from "@/features/tasks/schemas/collaboration.schema";
import type {
  StorageFileWithUploader,
  TaskCommentWithAuthor,
} from "@/features/tasks/services/collaboration.service";
import type {
  ProfileRow,
  ProjectRow,
  TaskAssignmentRow,
  TaskChecklistRow,
  TaskResourceRow,
  TaskReviewRow,
  TaskRow,
  TaskStatus,
  TaskStatusHistoryRow,
} from "@/types/database.types";

export interface TaskAssigneeSummary {
  id: string;
  user_id: string;
  is_primary: boolean;
  assigned_at: string;
  profile: Pick<ProfileRow, "id" | "full_name" | "email" | "avatar_url"> | null;
}

export interface TaskLatestDraft {
  kind: "resource" | "file";
  id: string;
  label: string;
  url: string | null;
  created_at: string;
  total_links?: number;
}

export interface TaskListItem extends TaskRow {
  project: Pick<ProjectRow, "id" | "name" | "status"> | null;
  task_assignments: TaskAssigneeSummary[];
  latest_draft?: TaskLatestDraft | null;
}

export interface TaskDetail extends TaskListItem {
  resources: TaskResourceRow[];
  checklists: TaskChecklistRow[];
  reviews: Array<
    TaskReviewRow & {
      reviewer: Pick<ProfileRow, "id" | "full_name"> | null;
    }
  >;
  status_history: Array<
    TaskStatusHistoryRow & {
      actor: Pick<ProfileRow, "id" | "full_name"> | null;
    }
  >;
  comments: TaskCommentWithAuthor[];
  files: StorageFileWithUploader[];
  collaboration_migration_pending: boolean;
}

export async function listTasks(rawQuery: Record<string, string | undefined>) {
  const query = listTasksQuerySchema.parse(rawQuery);
  const { supabase, userId } = await requireAuthenticatedContext();

  let assigneeTaskIds: string[] | null = null;
  if (query.assignee_id) {
    const { data: rows, error: assignErr } = await supabase
      .from("task_assignments")
      .select("task_id")
      .eq("user_id", query.assignee_id);
    if (assignErr) throw mapPostgresError(assignErr);
    assigneeTaskIds = (rows ?? []).map((r) => r.task_id);
    if (assigneeTaskIds.length === 0) {
      return {
        data: [] as TaskListItem[],
        pagination: buildPagination(query.page, query.limit, 0),
      };
    }
  }

  const from = (query.page - 1) * query.limit;
  const to = from + query.limit - 1;

  let builder = supabase
    .from("tasks")
    .select(
      "*, project:projects!tasks_project_id_fkey(id, name, status), task_assignments(id, user_id, is_primary, assigned_at, profile:profiles!task_assignments_user_id_fkey(id, full_name, email, avatar_url))",
      { count: "exact" }
    )
    .is("archived_at", null)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (query.project_id === "request") {
    builder = builder.is("project_id", null);
  } else if (query.project_id) {
    builder = builder.eq("project_id", query.project_id);
  }
  if (query.status) builder = builder.eq("status", query.status);
  if (query.priority) builder = builder.eq("priority", query.priority);
  if (query.due_date_from) builder = builder.gte("due_date", `${query.due_date_from}T00:00:00Z`);
  if (query.due_date_to) builder = builder.lte("due_date", `${query.due_date_to}T23:59:59Z`);
  if (query.search) builder = builder.ilike("title", `%${query.search}%`);
  if (assigneeTaskIds) builder = builder.in("id", assigneeTaskIds);

  const { data, count, error } = await builder;
  if (error) {
    throw mapPostgresError(error);
  }

  const rawTasks = (data ?? []) as unknown as TaskListItem[];
  const taskIds = rawTasks.map((t) => t.id);

  if (taskIds.length > 0) {
    /* [DISABLED TEMPORARILY] Query storage_files dinonaktifkan sementara mengikuti
     * penonaktifan fitur File Unggahan Langsung. Draft terakhir saat ini murni
     * membaca tautan terbaru dari task_resources (termasuk link hasil QC).
     */
    const resourcesRes = await supabase
      .from("task_resources")
      .select("id, task_id, name, url, resource_type, created_at")
      .in("task_id", taskIds)
      .order("created_at", { ascending: false });

    const latestProductionByTask = new Map<
      string,
      { draft: TaskLatestDraft; count: number }
    >();
    const latestFallbackByTask = new Map<
      string,
      { draft: TaskLatestDraft; count: number }
    >();

    if (!resourcesRes.error) {
      for (const resRow of resourcesRes.data ?? []) {
        const targetMap =
          resRow.resource_type !== "reference"
            ? latestProductionByTask
            : latestFallbackByTask;
        const existing = targetMap.get(resRow.task_id);
        if (!existing) {
          targetMap.set(resRow.task_id, {
            draft: {
              kind: "resource",
              id: resRow.id,
              label: resRow.name,
              url: resRow.url,
              created_at: resRow.created_at,
              total_links: 1,
            },
            count: 1,
          });
        } else {
          existing.count += 1;
          existing.draft.total_links = existing.count;
        }
      }
    }

    for (const task of rawTasks) {
      const productionEntry = latestProductionByTask.get(task.id);
      const fallbackEntry = latestFallbackByTask.get(task.id);
      task.latest_draft =
        productionEntry?.draft ?? fallbackEntry?.draft ?? null;
    }
  }

  return {
    data: sortTasksForUser(rawTasks, userId),
    pagination: buildPagination(query.page, query.limit, count ?? 0),
  };
}

export async function getTaskDetail(taskId: string): Promise<TaskDetail> {
  const id = uuidSchema.parse(taskId);
  const { supabase } = await requireAuthenticatedContext();

  const { data: task, error } = await supabase
    .from("tasks")
    .select(
      "*, project:projects!tasks_project_id_fkey(id, name, status), task_assignments(id, user_id, is_primary, assigned_at, profile:profiles!task_assignments_user_id_fkey(id, full_name, email, avatar_url))"
    )
    .eq("id", id)
    .is("archived_at", null)
    .single();

  if (error || !task) {
    throw new AppError("NOT_FOUND", "Tugas tidak ditemukan atau di luar akses Anda.", 404);
  }

  const [
    resourcesRes,
    checklistsRes,
    reviewsRes,
    historyRes,
    commentsRes,
  ] = await Promise.all([
    supabase
      .from("task_resources")
      .select("*")
      .eq("task_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("task_checklists")
      .select("*")
      .eq("task_id", id)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("task_reviews")
      .select("*, reviewer:profiles!task_reviews_reviewer_id_fkey(id, full_name)")
      .eq("task_id", id)
      .order("reviewed_at", { ascending: false }),
    supabase
      .from("task_status_history")
      .select("*, actor:profiles!task_status_history_changed_by_fkey(id, full_name)")
      .eq("task_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("task_comments")
      .select(
        "*, author:profiles!task_comments_user_id_fkey(id, full_name, role, avatar_url)"
      )
      .eq("task_id", id)
      .order("created_at", { ascending: true }),
    /* [DISABLED TEMPORARILY] Query storage_files dinonaktifkan sementara.
    supabase
      .from("storage_files")
      .select("*, uploader:profiles!storage_files_uploaded_by_fkey(id, full_name)")
      .eq("task_id", id)
      .order("created_at", { ascending: false }),
    */
  ]);

  const collaborationMigrationPending = isMissingRelationError(
    commentsRes.error
  );

  return {
    ...(task as unknown as TaskListItem),
    resources: resourcesRes.data ?? [],
    checklists: checklistsRes.data ?? [],
    reviews: (reviewsRes.data ?? []) as unknown as TaskDetail["reviews"],
    status_history: (historyRes.data ?? []) as unknown as TaskDetail["status_history"],
    comments: collaborationMigrationPending
      ? []
      : ((commentsRes.data ?? []) as unknown as TaskCommentWithAuthor[]),
    files: [],
    collaboration_migration_pending: collaborationMigrationPending,
  };
}

export async function createTask(rawInput: unknown): Promise<TaskRow> {
  const input = createTaskSchema.parse(rawInput);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);
  const isHead = isHeadOfMediaRole(profile.role);

  const projectId = input.project_id ?? null;
  const customProjectLabel = projectId ? null : (input.custom_project_label ?? null);
  const effectiveAssigneeIds = isHead ? (input.assignee_ids ?? null) : [profile.id];
  const effectivePrimaryId = isHead ? (input.primary_assignee_id ?? null) : profile.id;

  const { data, error } = await supabase.rpc("create_task_with_assignments", {
    p_project_id: projectId,
    p_title: input.title,
    p_description: input.description ?? null,
    p_priority: input.priority,
    p_start_date: input.start_date ?? null,
    p_due_date: input.due_date ?? null,
    p_publish_at: input.publish_at ?? null,
    p_assignee_ids: effectiveAssigneeIds,
    p_primary_assignee_id: effectivePrimaryId,
    p_custom_project_label: customProjectLabel,
  });

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Create task failed" });
  }

  const dueSummary = data.due_date
    ? `\n\nDeadline produksi: ${formatDateTime(data.due_date)}`
    : "";

  if (isHead && effectiveAssigneeIds && effectiveAssigneeIds.length > 0) {
    const assigneeIds = [...effectiveAssigneeIds];
    const fallbackLabel = projectId
      ? null
      : formatTaskProjectLabel(null, customProjectLabel);
    const contextSuffix = fallbackLabel ? ` (${fallbackLabel})` : "";
    scheduleEmailDispatch(async () => {
      await notifyUsersByEmailIfEnabled({
        supabaseAdmin: createAdminSupabaseClient(),
        userIds: assigneeIds,
        excludeUserId: profile.id,
        category: "assigned",
        subject: `[DinarKR] Tugas baru ditugaskan: ${data.title}`,
        title: `Tugas baru: ${data.title}`,
        text: `${profile.full_name} menugaskan Anda pada tugas "${data.title}"${contextSuffix}.${dueSummary}\n\nSilakan buka workspace untuk membaca brief dan checklist pelaksanaan.`,
        actionPath: `/tasks/${data.id}`,
        ctaLabel: "Buka Tugas",
      });
    });
  } else if (!isHead) {
    scheduleEmailDispatch(async () => {
      const admin = createAdminSupabaseClient();
      const [headsRes, projectRes] = await Promise.all([
        admin
          .from("profiles")
          .select("id")
          .eq("role", "head_of_media")
          .eq("is_active", true),
        projectId
          ? admin.from("projects").select("name").eq("id", projectId).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const headIds = (headsRes.data ?? []).map((h) => h.id);
      if (headIds.length === 0) return;

      const contextLabel = formatTaskProjectLabel(
        projectRes.data?.name ?? null,
        customProjectLabel
      );

      await notifyUsersByEmailIfEnabled({
        supabaseAdmin: admin,
        userIds: headIds,
        excludeUserId: profile.id,
        category: "assigned",
        subject: `[DinarKR] Tugas baru dari tim (${contextLabel}): ${data.title}`,
        title: `Tugas baru dari ${profile.full_name}`,
        text: `${profile.full_name} menambahkan tugas "${data.title}" (${contextLabel}) dengan dirinya otomatis sebagai PIC Utama.${dueSummary}\n\nBuka workspace untuk memantau brief, jadwal, dan progres produksinya.`,
        actionPath: `/tasks/${data.id}`,
        ctaLabel: "Buka Tugas",
      });
    });
  }

  return data;
}

export async function updateTask(
  taskId: string,
  rawInput: unknown
): Promise<TaskRow> {
  const id = uuidSchema.parse(taskId);
  const input = updateTaskSchema.parse(rawInput);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("tasks")
    .update({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.start_date !== undefined ? { start_date: input.start_date } : {}),
      ...(input.due_date !== undefined ? { due_date: input.due_date } : {}),
      ...(input.publish_at !== undefined ? { publish_at: input.publish_at } : {}),
      ...(input.custom_project_label !== undefined
        ? { custom_project_label: input.custom_project_label }
        : {}),
    })
    .eq("id", id)
    .is("archived_at", null)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "NOT_FOUND: Task not found" });
  }

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: id,
    action: "task_updated",
    details: { title: data.title, priority: data.priority },
  });

  scheduleEmailDispatch(async () => {
    const admin = createAdminSupabaseClient();
    const { data: assignments } = await admin
      .from("task_assignments")
      .select("user_id")
      .eq("task_id", id);

    const recipientIds = (assignments ?? []).map((a) => a.user_id);
    if (recipientIds.length === 0) return;

    const changedFields: string[] = [];
    if (input.title !== undefined) changedFields.push("judul");
    if (input.description !== undefined) changedFields.push("brief");
    if (input.priority !== undefined) changedFields.push("prioritas");
    if (input.start_date !== undefined || input.due_date !== undefined || input.publish_at !== undefined) {
      changedFields.push("jadwal/deadline");
    }

    const detailLine =
      changedFields.length > 0
        ? `Bagian yang diperbarui: ${changedFields.join(", ")}.`
        : "Detail tugas telah diperbarui.";

    await notifyUsersByEmailIfEnabled({
      supabaseAdmin: admin,
      userIds: recipientIds,
      excludeUserId: profile.id,
      category: "assigned",
      subject: `[DinarKR] Pembaruan tugas: ${data.title}`,
      title: `Tugas diperbarui: ${data.title}`,
      text: `${profile.full_name} memperbarui tugas "${data.title}". ${detailLine}`,
      actionPath: `/tasks/${id}`,
      ctaLabel: "Lihat Perubahan",
    });
  });

  return data;
}

export async function archiveTask(taskId: string): Promise<TaskRow> {
  const id = uuidSchema.parse(taskId);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("tasks")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .is("archived_at", null)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "NOT_FOUND: Task not found" });
  }

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: id,
    action: "task_archived",
    details: { title: data.title },
  });

  return data;
}

export async function getTaskAssignments(taskId: string) {
  const id = uuidSchema.parse(taskId);
  const { supabase } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("task_assignments")
    .select(
      "id, task_id, user_id, is_primary, assigned_by, assigned_at, profile:profiles!task_assignments_user_id_fkey(id, full_name, email, avatar_url)"
    )
    .eq("task_id", id)
    .order("is_primary", { ascending: false })
    .order("assigned_at", { ascending: true });

  if (error) throw mapPostgresError(error);
  return data ?? [];
}

export async function assignTaskMembers(
  taskId: string,
  rawInput: unknown
): Promise<TaskAssignmentRow[]> {
  const id = uuidSchema.parse(taskId);
  const input = assignMembersSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const rows = input.user_ids.map((memberId) => ({
    task_id: id,
    user_id: memberId,
    is_primary: false,
    assigned_by: userId,
  }));

  const { error: insertError } = await supabase
    .from("task_assignments")
    .upsert(rows, { onConflict: "task_id,user_id", ignoreDuplicates: true });

  if (insertError) {
    throw mapPostgresError(insertError);
  }

  const assignedIds = [...input.user_ids];
  const primaryAssignedId = input.primary_assignee_id ?? null;

  let finalAssignments: TaskAssignmentRow[] = [];

  if (primaryAssignedId) {
    const { data: updated, error: primaryError } = await supabase.rpc(
      "set_primary_task_assignee",
      {
        p_task_id: id,
        p_user_id: primaryAssignedId,
      }
    );
    if (primaryError) throw mapPostgresError(primaryError);
    finalAssignments = updated ?? [];
  } else {
    await recordActivityLog({
      supabase,
      entityType: "task",
      entityId: id,
      action: "task_assigned",
      details: { user_ids: assignedIds },
    });

    const { data, error } = await supabase
      .from("task_assignments")
      .select("*")
      .eq("task_id", id)
      .order("is_primary", { ascending: false });

    if (error) throw mapPostgresError(error);
    finalAssignments = data ?? [];
  }

  // Notify newly assigned members via in-app notification + background email
  scheduleEmailDispatch(async () => {
    const admin = createAdminSupabaseClient();
    const { data: taskRow } = await admin
      .from("tasks")
      .select("id, title, due_date")
      .eq("id", id)
      .maybeSingle();

    const taskTitle = taskRow?.title ?? "Tugas produksi";
    const dueInfo = taskRow?.due_date
      ? `\n\nDeadline produksi: ${formatDateTime(taskRow.due_date)}`
      : "";

    const otherRecipients = assignedIds.filter((uid) => uid !== userId);
    if (otherRecipients.length > 0) {
      await admin
        .from("notifications")
        .insert(
          otherRecipients.map((recipientId) => ({
            user_id: recipientId,
            title: `Anda ditugaskan pada "${taskTitle}"`,
            message: `${profile.full_name} menugaskan Anda sebagai PIC${
              recipientId === primaryAssignedId ? " Utama" : ""
            } pada tugas "${taskTitle}".`,
            type: "task_assigned",
            reference_type: "task",
            reference_id: id,
          }))
        )
        .then(undefined, () => undefined);
    }

    await notifyUsersByEmailIfEnabled({
      supabaseAdmin: admin,
      userIds: assignedIds,
      excludeUserId: userId,
      category: "assigned",
      subject: `[DinarKR] Penugasan tugas baru: ${taskTitle}`,
      title: `Anda ditugaskan pada "${taskTitle}"`,
      text: `${profile.full_name} menugaskan Anda sebagai PIC pada tugas "${taskTitle}".${dueInfo}`,
      actionPath: `/tasks/${id}`,
      ctaLabel: "Buka Tugas",
    });
  });

  return finalAssignments;
}

export async function setPrimaryTaskAssignee(
  taskId: string,
  memberUserId: string,
  rawInput: unknown
): Promise<TaskAssignmentRow[]> {
  const id = uuidSchema.parse(taskId);
  const targetUserId = uuidSchema.parse(memberUserId);
  setPrimaryAssigneeSchema.parse(rawInput);

  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase.rpc("set_primary_task_assignee", {
    p_task_id: id,
    p_user_id: targetUserId,
  });

  if (error) throw mapPostgresError(error);

  if (targetUserId !== userId) {
    scheduleEmailDispatch(async () => {
      const admin = createAdminSupabaseClient();
      const { data: taskRow } = await admin
        .from("tasks")
        .select("id, title")
        .eq("id", id)
        .maybeSingle();

      const taskTitle = taskRow?.title ?? "Tugas produksi";
      await notifyUserByEmailIfEnabled({
        supabaseAdmin: admin,
        userId: targetUserId,
        category: "assigned",
        subject: `[DinarKR] Anda ditetapkan sebagai PIC Utama: ${taskTitle}`,
        title: `PIC Utama untuk "${taskTitle}"`,
        text: `${profile.full_name} menetapkan Anda sebagai PIC Utama pada tugas "${taskTitle}".`,
        actionPath: `/tasks/${id}`,
        ctaLabel: "Buka Tugas",
      });
    });
  }

  return data ?? [];
}

export async function removeTaskAssignment(
  taskId: string,
  memberUserId: string
): Promise<void> {
  const id = uuidSchema.parse(taskId);
  const targetUserId = uuidSchema.parse(memberUserId);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { error } = await supabase
    .from("task_assignments")
    .delete()
    .eq("task_id", id)
    .eq("user_id", targetUserId);

  if (error) throw mapPostgresError(error);

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: id,
    action: "task_unassigned",
    details: { removed_user_id: targetUserId },
  });
}

export async function getTaskResources(taskId: string): Promise<TaskResourceRow[]> {
  const id = uuidSchema.parse(taskId);
  const { supabase } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("task_resources")
    .select("*")
    .eq("task_id", id)
    .order("created_at", { ascending: false });

  if (error) throw mapPostgresError(error);
  return data ?? [];
}

async function assertAssignedToTaskOrHead(
  supabase: Awaited<ReturnType<typeof requireAuthenticatedContext>>["supabase"],
  taskId: string,
  userId: string,
  role: ProfileRow["role"]
): Promise<void> {
  if (isHeadOfMediaRole(role)) return;

  const { data: assignment, error } = await supabase
    .from("task_assignments")
    .select("id")
    .eq("task_id", taskId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw mapPostgresError(error);
  if (!assignment) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya PIC yang ditugaskan atau Head of Media yang dapat mengelola link hasil produksi tugas ini.",
      403
    );
  }
}

export async function addTaskResource(
  taskId: string,
  rawInput: unknown
): Promise<TaskResourceRow> {
  const id = uuidSchema.parse(taskId);
  const input = addResourceSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const isHead = isHeadOfMediaRole(profile.role);
  if (!isHead && input.resource_type === "reference") {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Head of Media yang dapat menambahkan Referensi Brief.",
      403
    );
  }

  await assertAssignedToTaskOrHead(supabase, id, userId, profile.role);

  const resolvedType =
    !isHead && input.resource_type !== "google_drive" && input.resource_type !== "external_link"
      ? /drive\.google\.com/i.test(input.url)
        ? "google_drive"
        : "external_link"
      : input.resource_type;

  const { data, error } = await supabase
    .from("task_resources")
    .insert({
      task_id: id,
      name: input.name,
      url: input.url,
      resource_type: resolvedType,
      added_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Add resource failed" });
  }

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: id,
    action: "resource_added",
    details: { name: data.name, resource_type: data.resource_type },
  });

  return data;
}

export async function updateTaskResource(
  taskId: string,
  resourceId: string,
  rawInput: unknown
): Promise<TaskResourceRow> {
  const tId = uuidSchema.parse(taskId);
  const rId = uuidSchema.parse(resourceId);
  const input = updateResourceSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const isHead = isHeadOfMediaRole(profile.role);
  await assertAssignedToTaskOrHead(supabase, tId, userId, profile.role);

  const { data: existing, error: lookupError } = await supabase
    .from("task_resources")
    .select("*")
    .eq("id", rId)
    .eq("task_id", tId)
    .maybeSingle();

  if (lookupError) throw mapPostgresError(lookupError);
  if (!existing) {
    throw new AppError("NOT_FOUND", "Tautan tidak ditemukan.", 404);
  }

  if (!isHead) {
    if (existing.resource_type === "reference" || input.resource_type === "reference") {
      throw new AppError(
        "FORBIDDEN",
        "Referensi Brief hanya dapat diubah oleh Head of Media.",
        403
      );
    }
    if (existing.added_by !== userId) {
      throw new AppError(
        "FORBIDDEN",
        "Anda hanya dapat mengubah tautan hasil produksi yang Anda tambahkan sendiri.",
        403
      );
    }
  }

  const nextUrl = input.url ?? existing.url;
  const nextType =
    input.resource_type ??
    (existing.resource_type === "reference"
      ? "reference"
      : /drive\.google\.com/i.test(nextUrl)
        ? "google_drive"
        : "external_link");

  const { data, error } = await supabase
    .from("task_resources")
    .update({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.url !== undefined ? { url: input.url } : {}),
      resource_type: nextType,
    })
    .eq("id", rId)
    .eq("task_id", tId)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Update resource failed" });
  }

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: tId,
    action: "resource_updated",
    details: {
      resource_id: rId,
      name: data.name,
      resource_type: data.resource_type,
    },
  });

  return data;
}

export async function deleteTaskResource(
  taskId: string,
  resourceId: string
): Promise<void> {
  const tId = uuidSchema.parse(taskId);
  const rId = uuidSchema.parse(resourceId);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const isHead = isHeadOfMediaRole(profile.role);
  await assertAssignedToTaskOrHead(supabase, tId, userId, profile.role);

  const { data: existing, error: lookupError } = await supabase
    .from("task_resources")
    .select("id, name, resource_type, added_by")
    .eq("id", rId)
    .eq("task_id", tId)
    .maybeSingle();

  if (lookupError) throw mapPostgresError(lookupError);
  if (!existing) {
    throw new AppError("NOT_FOUND", "Tautan tidak ditemukan.", 404);
  }

  if (!isHead) {
    if (existing.resource_type === "reference") {
      throw new AppError(
        "FORBIDDEN",
        "Referensi Brief hanya dapat dihapus oleh Head of Media.",
        403
      );
    }
    if (existing.added_by !== userId) {
      throw new AppError(
        "FORBIDDEN",
        "Anda hanya dapat menghapus tautan hasil produksi yang Anda tambahkan sendiri.",
        403
      );
    }
  }

  const { error } = await supabase
    .from("task_resources")
    .delete()
    .eq("id", rId)
    .eq("task_id", tId);

  if (error) throw mapPostgresError(error);

  await recordActivityLog({
    supabase,
    entityType: "task",
    entityId: tId,
    action: "resource_deleted",
    details: { resource_id: rId, name: existing.name },
  });
}

export async function getTaskChecklists(taskId: string): Promise<TaskChecklistRow[]> {
  const id = uuidSchema.parse(taskId);
  const { supabase } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("task_checklists")
    .select("*")
    .eq("task_id", id)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw mapPostgresError(error);
  return data ?? [];
}

export async function createChecklistItem(
  taskId: string,
  rawInput: unknown
): Promise<TaskChecklistRow> {
  const id = uuidSchema.parse(taskId);
  const input = createChecklistSchema.parse(rawInput);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const { data, error } = await supabase
    .from("task_checklists")
    .insert({
      task_id: id,
      title: input.title,
      position: input.position,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "Create checklist failed" });
  }

  return data;
}

export async function updateChecklistItem(
  checklistId: string,
  rawInput: unknown
): Promise<TaskChecklistRow> {
  const id = uuidSchema.parse(checklistId);
  const input = updateChecklistSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const patch: Partial<TaskChecklistRow> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.position !== undefined) patch.position = input.position;
  if (input.is_completed !== undefined) {
    patch.is_completed = input.is_completed;
    patch.completed_by = input.is_completed ? userId : null;
    patch.completed_at = input.is_completed ? new Date().toISOString() : null;
  }

  const { data, error } = await supabase
    .from("task_checklists")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "NOT_FOUND: Checklist not found" });
  }

  return data;
}

export async function deleteChecklistItem(checklistId: string): Promise<void> {
  const id = uuidSchema.parse(checklistId);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertCanWriteWorkspace(profile);

  const { error } = await supabase
    .from("task_checklists")
    .delete()
    .eq("id", id);

  if (error) throw mapPostgresError(error);
}

export interface WorkspaceChecklistItem {
  id: string;
  task_id: string;
  title: string;
  is_completed: boolean;
  position: number;
  completed_at: string | null;
  created_at: string;
  task: {
    id: string;
    title: string;
    status: TaskStatus;
    due_date: string | null;
    archived_at: string | null;
    project: { id: string; name: string } | null;
  };
}

export async function listWorkspaceChecklists(): Promise<WorkspaceChecklistItem[]> {
  const { supabase } = await requireAuthenticatedContext();

  const { data, error } = await supabase
    .from("task_checklists")
    .select(
      "id, task_id, title, is_completed, position, completed_at, created_at, task:tasks!inner(id, title, status, due_date, archived_at, project:projects(id, name))"
    )
    .order("is_completed", { ascending: true })
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(500);

  if (error) throw mapPostgresError(error);

  const rows = (data ?? []) as unknown as WorkspaceChecklistItem[];
  return rows.filter(
    (item) =>
      item.task &&
      item.task.archived_at === null &&
      item.task.status !== "cancelled"
  );
}
