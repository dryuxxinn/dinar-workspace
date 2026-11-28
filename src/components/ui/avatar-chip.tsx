import { getAvatarTone, getInitials } from "@/lib/utils/format";

interface AvatarChipProps {
  name: string;
  size?: "sm" | "md";
  isPrimary?: boolean;
}

export function AvatarChip({
  name,
  size = "sm",
  isPrimary = false,
}: AvatarChipProps) {
  const initials = getInitials(name);
  const bg = getAvatarTone(name);
  const dimensions = size === "md" ? "h-9 w-9 text-xs" : "h-7 w-7 text-[11px]";

  return (
    <span
      title={isPrimary ? `${name} (PIC Utama)` : name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ${dimensions} ${
        isPrimary ? "ring-2 ring-[var(--brand-gold)] ring-offset-1 ring-offset-[var(--bg-surface)]" : ""
      }`}
      style={{ backgroundColor: bg }}
      aria-label={isPrimary ? `${name}, PIC Utama` : name}
    >
      {initials}
    </span>
  );
}
