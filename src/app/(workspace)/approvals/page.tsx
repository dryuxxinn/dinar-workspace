import type { Metadata } from "next";
import Link from "next/link";
import { listApprovalQueue } from "@/features/approvals";
import { ApprovalQueueClient } from "@/features/approvals/components/approval-queue-client";
import {
  isHeadOfMediaRole,
  requireAuthenticatedContext,
} from "@/lib/permissions/permissions";
import { EmptyState } from "@/components/ui/state-feedback";

export const metadata: Metadata = {
  title: "Approval & QC",
};

export default async function ApprovalsPage() {
  const { profile } = await requireAuthenticatedContext();

  if (!isHeadOfMediaRole(profile.role)) {
    return (
      <EmptyState
        title="Halaman khusus Head of Media"
        description="Hanya Head of Media yang memiliki kewenangan pemeriksaan QC dan persetujuan materi. Pantau hasil review tugas Anda melalui Board Produksi."
        action={
          <Link
            href="/tasks"
            className="inline-flex h-10 items-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-xs font-bold text-[var(--brand-primary-ink)]"
          >
            Kembali ke Board Produksi
          </Link>
        }
      />
    );
  }

  const queueRes = await listApprovalQueue({ page: "1", limit: "100" });

  return <ApprovalQueueClient initialQueue={queueRes.data} />;
}
