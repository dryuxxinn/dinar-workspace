import {
  DEFAULT_WORKSPACE_BRANDING,
  getWorkspaceMonogram,
  type WorkspaceBranding,
} from "@/features/workspace-settings/schemas/workspace-settings.schema";

interface BrandWordmarkProps {
  compact?: boolean;
  branding?: WorkspaceBranding;
}

/**
 * Renders the dynamic workspace logo, name, subtitle, tagline, and team hub label
 * managed by Head of Media in /settings, falling back cleanly to the default monogram.
 */
export function BrandWordmark({
  compact = false,
  branding = DEFAULT_WORKSPACE_BRANDING,
}: BrandWordmarkProps) {
  const logoUrl =
    branding.logo_url?.trim() ||
    process.env.NEXT_PUBLIC_BRAND_LOGO_URL?.trim() ||
    null;
  const monogram = getWorkspaceMonogram(branding.workspace_name);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2.5">
        {logoUrl ? (
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-default)] bg-white p-1 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl}
              alt={`Logo ${branding.workspace_name} ${branding.workspace_subtitle}`}
              width={32}
              height={32}
              fetchPriority="high"
              className="h-full w-full object-contain"
            />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--hero-bg)] font-editorial text-sm font-bold tracking-wide text-[var(--brand-gold)]"
          >
            {monogram}
          </span>
        )}
        <div className="min-w-0 leading-tight">
          <div className="truncate font-editorial text-lg font-bold tracking-tight text-[var(--brand-khaki)] uppercase">
            {branding.workspace_name}
          </div>
          <div className="truncate text-[11px] font-semibold tracking-wide text-[var(--text-primary)]">
            {branding.workspace_subtitle}
          </div>
        </div>
      </div>

      {!compact && (
        <div className="mt-2 border-t border-[var(--border-default)] pt-2.5">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            {branding.tagline}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <span className="truncate text-base font-bold text-[var(--brand-primary)]">
              {branding.team_hub_label}
            </span>
            <span className="shrink-0 rounded-full border border-[var(--border-strong)] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--brand-khaki)] uppercase">
              Team Hub
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
