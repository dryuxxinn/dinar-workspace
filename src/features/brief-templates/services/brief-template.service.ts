import {
  assertHeadOfMedia,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { AppError, mapPostgresError } from "@/lib/errors/app-error";
import { uuidSchema } from "@/lib/validations/common";
import { recordActivityLog } from "@/features/activity-logs";
import {
  createBriefTemplateSchema,
  updateBriefTemplateSchema,
} from "@/features/brief-templates/schemas/brief-template.schema";
import { DEFAULT_DINARKR_TEMPLATES } from "@/features/brief-templates/constants/default-templates";
import type { BriefTemplateRow } from "@/types/database.types";

export interface BriefTemplatesResult {
  data: BriefTemplateRow[];
  migrationPending: boolean;
}

export async function listBriefTemplates(options?: {
  includeInactive?: boolean;
}): Promise<BriefTemplatesResult> {
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  let builder = supabase
    .from("brief_templates")
    .select("*")
    .order("created_at", { ascending: true })
    .order("name", { ascending: true });

  if (!options?.includeInactive) {
    builder = builder.eq("is_active", true);
  }

  const { data, error } = await builder;

  if (error) {
    if (
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      error.message.includes("brief_templates")
    ) {
      return { data: [], migrationPending: true };
    }
    throw mapPostgresError(error);
  }

  return { data: data ?? [], migrationPending: false };
}

export async function getBriefTemplateById(
  templateId: string
): Promise<BriefTemplateRow> {
  const id = uuidSchema.parse(templateId);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("brief_templates")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    throw new AppError("NOT_FOUND", "Template brief tidak ditemukan.", 404);
  }

  return data;
}

export async function createBriefTemplate(
  rawInput: unknown
): Promise<BriefTemplateRow> {
  const input = createBriefTemplateSchema.parse(rawInput);
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("brief_templates")
    .insert({
      name: input.name,
      category: input.category,
      objective: input.objective ?? null,
      output_specs: input.output_specs ?? null,
      brief_body: input.brief_body,
      default_priority: input.default_priority,
      default_checklists: input.default_checklists,
      reference_notes: input.reference_notes ?? null,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel brief_templates belum tersedia. Jalankan migrasi SQL 0014 di Supabase terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(error);
  }

  if (!data) {
    throw new AppError("DATABASE_ERROR", "Gagal membuat template brief.", 500);
  }

  await recordActivityLog({
    supabase,
    entityType: "brief_template",
    entityId: data.id,
    action: "brief_template_created",
    details: { name: data.name, category: data.category },
  });

  return data;
}

export async function updateBriefTemplate(
  templateId: string,
  rawInput: unknown
): Promise<BriefTemplateRow> {
  const id = uuidSchema.parse(templateId);
  const input = updateBriefTemplateSchema.parse(rawInput);
  const { supabase, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data, error } = await supabase
    .from("brief_templates")
    .update({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.objective !== undefined ? { objective: input.objective } : {}),
      ...(input.output_specs !== undefined
        ? { output_specs: input.output_specs }
        : {}),
      ...(input.brief_body !== undefined
        ? { brief_body: input.brief_body }
        : {}),
      ...(input.default_priority !== undefined
        ? { default_priority: input.default_priority }
        : {}),
      ...(input.default_checklists !== undefined
        ? { default_checklists: input.default_checklists }
        : {}),
      ...(input.reference_notes !== undefined
        ? { reference_notes: input.reference_notes }
        : {}),
      ...(input.is_active !== undefined ? { is_active: input.is_active } : {}),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw mapPostgresError(error ?? { message: "NOT_FOUND: Template not found" });
  }

  await recordActivityLog({
    supabase,
    entityType: "brief_template",
    entityId: data.id,
    action: "brief_template_updated",
    details: { name: data.name, is_active: data.is_active },
  });

  return data;
}

export async function archiveBriefTemplate(
  templateId: string
): Promise<BriefTemplateRow> {
  return updateBriefTemplate(templateId, { is_active: false });
}

export async function seedDefaultBriefTemplates(): Promise<{
  created_count: number;
  skipped_count: number;
  templates: BriefTemplateRow[];
}> {
  const { supabase, userId, profile } = await requireAuthenticatedContext();
  assertHeadOfMedia(profile);

  const { data: existing, error: existingErr } = await supabase
    .from("brief_templates")
    .select("id, name, is_active");

  if (existingErr) {
    if (existingErr.code === "42P01" || existingErr.code === "PGRST205") {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Tabel brief_templates belum tersedia. Jalankan migrasi SQL 0014 di Supabase terlebih dahulu.",
        503
      );
    }
    throw mapPostgresError(existingErr);
  }

  const existingNames = new Set(
    (existing ?? [])
      .filter((row) => row.is_active)
      .map((row) => row.name.trim().toLowerCase())
  );

  const toInsert = DEFAULT_DINARKR_TEMPLATES.filter(
    (preset) => !existingNames.has(preset.name.trim().toLowerCase())
  ).map((preset) => ({
    name: preset.name,
    category: preset.category,
    objective: preset.objective,
    output_specs: preset.output_specs,
    brief_body: preset.brief_body,
    default_priority: preset.default_priority,
    default_checklists: preset.default_checklists,
    reference_notes: preset.reference_notes,
    created_by: userId,
  }));

  if (toInsert.length > 0) {
    const { data: inserted, error: insertErr } = await supabase
      .from("brief_templates")
      .insert(toInsert)
      .select("*");

    if (insertErr) {
      throw mapPostgresError(insertErr);
    }

    if (inserted && inserted[0]) {
      await recordActivityLog({
        supabase,
        entityType: "brief_template",
        entityId: inserted[0].id,
        action: "brief_templates_seeded",
        details: { created_count: inserted.length },
      });
    }
  }

  const latest = await listBriefTemplates();
  return {
    created_count: toInsert.length,
    skipped_count: DEFAULT_DINARKR_TEMPLATES.length - toInsert.length,
    templates: latest.data,
  };
}
