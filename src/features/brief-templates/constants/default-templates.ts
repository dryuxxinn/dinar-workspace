import type { BriefTemplateRow, TaskPriority } from "@/types/database.types";

export interface DefaultBriefTemplatePreset {
  presetKey: string;
  name: string;
  category: string;
  objective: string;
  output_specs: string;
  brief_body: string;
  default_priority: TaskPriority;
  default_checklists: string[];
  reference_notes: string;
}

export const DEFAULT_DINARKR_TEMPLATES: readonly DefaultBriefTemplatePreset[] = [
  {
    presetKey: "preset-01-desain",
    name: "Brief desain",
    category: "Desain / Poster",
    objective: "Menyusun materi visual sesuai pesan utama dan identitas brand DinarKR.",
    output_specs: "Poster / Desain Visual (adaptasi feed & story)",
    brief_body: [
      "Tujuan dan audiens:",
      "Pesan utama & copy final:",
      "Ukuran dan format:",
      "Referensi visual & aset:",
      "PIC, deadline produksi, dan tanggal tayang:",
      "QC dan persetujuan:",
    ].join("\n"),
    default_priority: "medium",
    default_checklists: [
      "Cek brief, ukuran, dan identitas visual",
      "Siapkan desain utama dan adaptasi format",
      "Periksa ejaan, logo, dan hirarki informasi",
      "Kirim final serta file kerja untuk QC",
    ],
    reference_notes: "Lampirkan link folder aset mentah dan font resmi DinarKR.",
  },
  {
    presetKey: "preset-02-konten-naskah",
    name: "Brief konten & naskah",
    category: "Script / Naskah",
    objective: "Merumuskan hook, alur cerita, sumber fakta, dan CTA yang tajam sebelum produksi.",
    output_specs: "Naskah / Script Konten",
    brief_body: [
      "Tujuan dan audiens:",
      "Hook, pesan utama, dan CTA:",
      "Sumber fakta:",
      "Alur cerita & estimasi durasi:",
      "Shot list dan kebutuhan aset:",
      "QC dan tanggal tayang:",
    ].join("\n"),
    default_priority: "medium",
    default_checklists: [
      "Verifikasi fakta, nama tokoh, dan angka utama",
      "Susun hook 3 detik pertama dan CTA jelas",
      "Selaraskan alur naskah dengan shot list produksi",
      "Ajukan naskah final untuk QC Head of Media",
    ],
    reference_notes: "Sertakan referensi konten pembanding atau riset topik terkait.",
  },
  {
    presetKey: "preset-03-liputan-harian",
    name: "Brief liputan harian",
    category: "Koordinasi / Liputan",
    objective: "Menyelaraskan jadwal sesi, pembagian PIC, daftar bidikan, dan cut-off handoff harian.",
    output_specs: "Dokumen Liputan Harian",
    brief_body: [
      "Tujuan hari ini:",
      "Sesi, jam dan zona waktu, lokasi (konfirmasi):",
      "Shot list foto/video:",
      "PIC dan alat:",
      "Cut-off handoff & backup:",
      "Output dan deadline:",
      "Risiko & mitigasi:",
      "Keputusan Head of Media:",
    ].join("\n"),
    default_priority: "high",
    default_checklists: [
      "Konfirmasi jadwal sesi, zona waktu, dan lokasi terbaru",
      "Cek kesiapan alat, baterai, audio, dan kartu memori",
      "Lakukan backup dan handoff footage sebelum cut-off",
      "Laporkan kendala lapangan atau kebutuhan keputusan ke Head of Media",
    ],
    reference_notes: "Pastikan struktur folder Google Drive harian sudah disiapkan sebelum sesi dimulai.",
  },
  {
    presetKey: "preset-04-highlight-sesi",
    name: "Highlight sesi",
    category: "Video / Reels",
    objective: "Menghasilkan video highlight ringkas yang menangkap momen inti dan pesan utama sesi.",
    output_specs: "Reels / Video Highlight (9:16 & 16:9)",
    brief_body: [
      "Nama sesi & narasumber (verifikasi):",
      "Pesan utama:",
      "Opening, momen inti, closing:",
      "Footage & audio:",
      "Durasi dan rasio:",
      "Handoff editor:",
      "QC & deadline:",
    ].join("\n"),
    default_priority: "medium",
    default_checklists: [
      "Verifikasi penulisan nama dan jabatan narasumber",
      "Pilih footage terbaik dengan audio jernih dan subtitle akurat",
      "Sesuaikan durasi, rasio layar, dan identitas grafis DinarKR",
      "Kirim versi preview dan link master untuk QC",
    ],
    reference_notes: "Pastikan musik latar bebas klaim hak cipta dan volume vokal dominan.",
  },
  {
    presetKey: "preset-05-posting-pemenang",
    name: "Posting pemenang",
    category: "Awarding / Carousel",
    objective: "Memublikasikan apresiasi pemenang secara akurat, terverifikasi, dan sesuai waktu pengumuman.",
    output_specs: "Carousel / Posting Pemenang",
    brief_body: [
      "Nama, kategori & pencapaian (verifikasi):",
      "Bukti pengumuman resmi:",
      "Foto/profil & izin publikasi:",
      "Headline, caption & CTA:",
      "QC nama dan prestasi:",
      "Tahan tayang sampai diumumkan:",
    ].join("\n"),
    default_priority: "high",
    default_checklists: [
      "Cocokkan ejaan nama, kategori, dan pencapaian dengan daftar resmi",
      "Pastikan izin publikasi foto/profil sudah dikonfirmasi",
      "Cek kesesuaian headline, caption, tag akun, dan CTA",
      "Tahan publikasi hingga konfirmasi resmi Head of Media",
    ],
    reference_notes: "Jangan jadwalkan auto-publish sebelum pengumuman resmi berlangsung.",
  },
  {
    presetKey: "preset-06-recap-acara",
    name: "Recap acara",
    category: "Recap / Reels",
    objective: "Merangkum perjalanan acara secara utuh dari persiapan, pelaksanaan, hingga dampak pencapaian.",
    output_specs: "Reels / Video Recap Acara",
    brief_body: [
      "Tujuan dan audiens:",
      "Alur before, during, after:",
      "Momen pilihan & testimoni:",
      "Data pencapaian (verifikasi):",
      "Link master, musik dan izin:",
      "Versi review, QC, deadline:",
    ].join("\n"),
    default_priority: "medium",
    default_checklists: [
      "Kurasi momen utama before, during, after dan kutipan testimoni",
      "Verifikasi angka pencapaian acara bersama koordinator",
      "Pastikan lisensi musik, color grading, dan audio mixing rapi",
      "Unggah versi review untuk persetujuan akhir Head of Media",
    ],
    reference_notes: "Arsipkan proyek edit dan link file master setelah publikasi selesai.",
  },
] as const;

export function toVirtualPresetRows(): BriefTemplateRow[] {
  const now = new Date(0).toISOString();
  return DEFAULT_DINARKR_TEMPLATES.map((preset) => ({
    id: preset.presetKey,
    name: preset.name,
    category: preset.category,
    objective: preset.objective,
    output_specs: preset.output_specs,
    brief_body: preset.brief_body,
    default_priority: preset.default_priority,
    default_checklists: preset.default_checklists,
    reference_notes: preset.reference_notes,
    is_active: true,
    created_by: "system-preset",
    created_at: now,
    updated_at: now,
  }));
}

export function extractBriefPreviewLines(
  briefBody: string,
  maxLines = 4
): string[] {
  return briefBody
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, maxLines);
}
