"use client";

import { useState } from "react";
import { getAvatarTone, getInitials } from "@/lib/utils/format";

interface AvatarChipProps {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
  isPrimary?: boolean;
}

const SIZE_CONFIG: Record<
  "sm" | "md" | "lg",
  { className: string; px: number }
> = {
  sm: { className: "h-7 w-7 text-[11px]", px: 28 },
  md: { className: "h-9 w-9 text-xs", px: 36 },
  lg: { className: "h-16 w-16 text-lg", px: 64 },
};

export function AvatarChip({
  name,
  avatarUrl,
  size = "sm",
  isPrimary = false,
}: AvatarChipProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials = getInitials(name);
  const bg = getAvatarTone(name);
  const { className: dimensions, px } = SIZE_CONFIG[size];
  const normalizedUrl = avatarUrl?.trim() || null;
  const showImage = Boolean(normalizedUrl) && failedUrl !== normalizedUrl;
  const label = isPrimary ? `${name} (PIC Utama)` : name;

  return (
    <span
      title={label}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-white ${dimensions} ${
        isPrimary
          ? "ring-2 ring-[var(--brand-gold)] ring-offset-1 ring-offset-[var(--bg-surface)]"
          : ""
      }`}
      style={{ backgroundColor: bg }}
      aria-label={showImage ? undefined : label}
    >
      {showImage && normalizedUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={normalizedUrl}
          alt={label}
          width={px}
          height={px}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(normalizedUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        initials
      )}
    </span>
  );
}
