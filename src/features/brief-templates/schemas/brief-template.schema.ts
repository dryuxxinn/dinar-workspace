import { z } from "zod";
import { TASK_PRIORITIES } from "@/lib/constants/workspace";
import type { BriefTemplateRow, Json } from "@/types/database.types";

export const BRIEF_TEMPLATE_CATEGORIES = [
  "Desain / Poster",
  "Script / Naskah",
  "Koordinasi / Liputan",
  "Video / Reels",
  "Awarding / Carousel",
  "Recap / Reels",
  "Desain / Carousel",
  "Liputan Event",
  "Campaign / Promosi",
  "Copywriting / Artikel",
  "Konten Media",
] as const;

export const createBriefTemplateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama template minimal 3 karakter.")
    .max(200),
  category: z.string().trim().min(2).max(80).default("Konten Media"),
  objective: z.string().trim().max(1500).nullable().optional(),
  output_specs: z.string().trim().max(1500).nullable().optional(),
  brief_body: z
    .string()
    .trim()
    .min(10, "Isi struktur brief minimal 10 karakter.")
    .max(8000),
  default_priority: z.enum(TASK_PRIORITIES).default("medium"),
  default_checklists: z
    .array(z.string().trim().min(2).max(200))
    .max(25)
    .default([]),
  reference_notes: z.string().trim().max(2000).nullable().optional(),
});

export const updateBriefTemplateSchema = createBriefTemplateSchema
  .partial()
  .extend({
    is_active: z.boolean().optional(),
  });

export type CreateBriefTemplateInput = z.infer<typeof createBriefTemplateSchema>;
export type UpdateBriefTemplateInput = z.infer<typeof updateBriefTemplateSchema>;

export function parseTemplateChecklists(raw: Json | null | undefined): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function composeBriefFromTemplate(
  template: Pick<
    BriefTemplateRow,
    "objective" | "output_specs" | "brief_body" | "reference_notes"
  >
): string {
  const sections: string[] = [];

  if (template.objective?.trim()) {
    sections.push(`Tujuan Produksi:\n${template.objective.trim()}`);
  }
  if (template.output_specs?.trim()) {
    sections.push(`Spesifikasi Output:\n${template.output_specs.trim()}`);
  }
  if (template.brief_body.trim()) {
    sections.push(`Struktur Brief:\n${template.brief_body.trim()}`);
  }
  if (template.reference_notes?.trim()) {
    sections.push(`Referensi & Catatan:\n${template.reference_notes.trim()}`);
  }

  return sections.join("\n\n");
}
