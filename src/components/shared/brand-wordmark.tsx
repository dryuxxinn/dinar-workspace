interface BrandWordmarkProps {
  compact?: boolean;
}

/**
 * Supports an optional official logo asset via NEXT_PUBLIC_BRAND_LOGO_URL
 * (e.g. /images/dinarkr-logo.png), falling back cleanly to the confirmed
 * typographic wordmark when no official asset is configured (R-23, R-40).
 */
export function BrandWordmark({ compact = false }: BrandWordmarkProps) {
  const logoUrl = process.env.NEXT_PUBLIC_BRAND_LOGO_URL?.trim();

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2.5">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt="Logo DinarKR Media Workspace"
            width={36}
            height={36}
            fetchPriority="high"
            className="h-9 w-9 shrink-0 rounded-full object-contain"
          />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--hero-bg)] font-editorial text-sm font-bold tracking-wide text-[var(--brand-gold)]"
          >
            DK
          </span>
        )}
        <div className="min-w-0 leading-tight">
          <div className="font-editorial text-lg font-bold tracking-tight text-[var(--brand-khaki)]">
            DINAR
          </div>
          <div className="text-[11px] font-semibold tracking-wide text-[var(--text-primary)]">
            Media Workspace
          </div>
        </div>
      </div>

      {!compact && (
        <div className="mt-2 border-t border-[var(--border-default)] pt-2.5">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Create with purpose
          </p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-base font-bold text-[var(--brand-primary)]">
              Media
            </span>
            <span className="rounded-[4px] border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--brand-khaki)] uppercase">
              Team Hub
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
