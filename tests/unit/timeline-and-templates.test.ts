import { describe, expect, it } from "vitest";
import {
  createDependencySchema,
  wouldCreateDependencyCycle,
} from "@/features/timeline";
import {
  composeBriefFromTemplate,
  createBriefTemplateSchema,
  parseTemplateChecklists,
} from "@/features/brief-templates";

const TASK_A = "11111111-1111-4111-8111-111111111111";
const TASK_B = "22222222-2222-4222-8222-222222222222";
const TASK_C = "33333333-3333-4333-8333-333333333333";

describe("Timeline Dependencies & Cycle Detection", () => {
  it("rejects self-dependency and accepts valid dependency types", () => {
    expect(
      createDependencySchema.safeParse({
        task_id: TASK_A,
        depends_on_task_id: TASK_A,
      }).success
    ).toBe(false);

    expect(
      createDependencySchema.safeParse({
        task_id: TASK_B,
        depends_on_task_id: TASK_A,
        dependency_type: "finish_to_start",
      }).success
    ).toBe(true);
  });

  it("detects direct and transitive circular dependencies while allowing valid DAG edges", () => {
    const existing = [
      { task_id: TASK_B, depends_on_task_id: TASK_A }, // B depends on A
      { task_id: TASK_C, depends_on_task_id: TASK_B }, // C depends on B
    ];

    // Adding A depends on C would create A -> C -> B -> A cycle
    expect(wouldCreateDependencyCycle(existing, TASK_A, TASK_C)).toBe(true);
    // Adding A depends on B would create A -> B -> A cycle
    expect(wouldCreateDependencyCycle(existing, TASK_A, TASK_B)).toBe(true);
    // Adding C depends on A is a valid diamond DAG edge
    expect(wouldCreateDependencyCycle(existing, TASK_C, TASK_A)).toBe(false);
  });
});

describe("Brief Templates Schema & Composer", () => {
  it("validates brief template inputs and composes clean structured brief text", () => {
    const valid = createBriefTemplateSchema.safeParse({
      name: "Instagram Reels Produk",
      category: "Video / Reels",
      objective: "Memperkenalkan fitur utama produk",
      output_specs: "9:16 MP4 30-45 detik",
      brief_body: "Hook 3 detik awal, isi manfaat utama, lalu CTA.",
      default_priority: "high",
      default_checklists: ["Cek rasio 9:16", "Tambahkan subtitle"],
      reference_notes: "Gunakan panduan warna resmi DinarKR.",
    });
    expect(valid.success).toBe(true);

    const composed = composeBriefFromTemplate({
      objective: "Memperkenalkan fitur utama produk",
      output_specs: "9:16 MP4 30-45 detik",
      brief_body: "Hook 3 detik awal, isi manfaat utama, lalu CTA.",
      reference_notes: "Gunakan panduan warna resmi DinarKR.",
    });
    expect(composed).toContain("Tujuan Produksi:");
    expect(composed).toContain("Spesifikasi Output:");
    expect(composed).toContain("Struktur Brief:");
    expect(composed).toContain("Referensi & Catatan:");

    expect(parseTemplateChecklists([" Cek audio ", "", "Cek warna"])).toEqual([
      "Cek audio",
      "Cek warna",
    ]);
  });

  it("rejects brief template with overly short brief_body", () => {
    const invalid = createBriefTemplateSchema.safeParse({
      name: "Short",
      brief_body: "Pendek",
    });
    expect(invalid.success).toBe(false);
  });
});
