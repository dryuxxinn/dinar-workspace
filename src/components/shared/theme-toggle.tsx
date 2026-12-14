"use client";

import { useEffect, useState } from "react";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";

export type ThemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "color-scheme";

function readStoredPreference(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return "system";
}

function getSystemScheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyMetaColorScheme(pref: ThemePreference): void {
  const metas = Array.from(
    document.querySelectorAll<HTMLMetaElement>('meta[name="color-scheme"]')
  );
  const value = pref === "system" ? "light dark" : pref;
  if (metas.length === 0) return;

  metas[0].content = value;
  for (let i = 1; i < metas.length; i += 1) {
    metas[i].remove();
  }
}

export function setThemePreference(pref: ThemePreference): void {
  try {
    if (pref === "system") {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Still apply visually even if localStorage is blocked.
  }
  applyMetaColorScheme(pref);
  window.dispatchEvent(new Event("dinarkr-theme-change"));
}

/**
 * Two-state chrome toggle following modern-web-guidance `dark-mode-toggle`:
 * switches to opposite of currently rendered scheme, and removes stored override
 * when returning to match the current system preference.
 */
export function ThemeToggleButton({
  iconOnly = false,
}: {
  iconOnly?: boolean;
} = {}) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const sync = () => {
      applyMetaColorScheme(readStoredPreference());
      setTick((n) => n + 1);
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        sync();
      }
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("dinarkr-theme-change", sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("dinarkr-theme-change", sync);
    };
  }, []);

  function handleToggle() {
    const stored = readStoredPreference();
    const system = getSystemScheme();
    const rendered = stored === "system" ? system : stored;
    const target = rendered === "dark" ? "light" : "dark";

    if (target === system) {
      setThemePreference("system");
    } else {
      setThemePreference(target);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label="Ganti mode terang atau gelap"
      title="Ganti mode terang atau gelap"
      className={
        iconOnly
          ? "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_2px_10px_rgba(20,40,47,0.05)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)] active:scale-[0.98]"
          : "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-subtle)] active:scale-[0.98]"
      }
    >
      <span className="theme-icon-to-dark items-center gap-1.5">
        <WorkspaceIcon name="moon" size={16} />
        {!iconOnly && <span className="hidden sm:inline">Mode gelap</span>}
        <span className="visually-hidden">Ganti ke tema gelap</span>
      </span>
      <span className="theme-icon-to-light items-center gap-1.5">
        <WorkspaceIcon name="sun" size={16} />
        {!iconOnly && <span className="hidden sm:inline">Mode terang</span>}
        <span className="visually-hidden">Ganti ke tema terang</span>
      </span>
    </button>
  );
}

/**
 * Three-state preference selector for /settings page (System / Light / Dark).
 */
export function ThemePreferenceControl() {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      setPreference(readStoredPreference());
      setSystemScheme(media.matches ? "dark" : "light");
    };
    update();

    const onMediaChange = (event: MediaQueryListEvent) => {
      setSystemScheme(event.matches ? "dark" : "light");
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) update();
    };

    media.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    window.addEventListener("dinarkr-theme-change", update);
    return () => {
      media.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("dinarkr-theme-change", update);
    };
  }, []);

  const options: Array<{ value: ThemePreference; label: string; helper: string }> = [
    {
      value: "system",
      label: `Ikuti sistem (saat ini ${systemScheme === "dark" ? "Gelap" : "Terang"})`,
      helper: "Otomatis menyesuaikan pengaturan perangkat Anda.",
    },
    {
      value: "light",
      label: "Terang (Default DinarKR)",
      helper: "Kanvas off-white bersih dengan petrol teal dan warm khaki.",
    },
    {
      value: "dark",
      label: "Gelap",
      helper: "Permukaan petrol slate gelap yang nyaman untuk sesi malam.",
    },
  ];

  return (
    <fieldset className="space-y-2.5">
      <legend className="text-sm font-semibold text-[var(--text-primary)]">
        Preferensi tampilan
      </legend>
      <div className="grid gap-2.5 sm:grid-cols-3">
        {options.map((option) => {
          const checked = preference === option.value;
          return (
            <label
              key={option.value}
              className={`flex min-h-11 flex-col justify-between rounded-[8px] border p-3.5 transition-colors ${
                checked
                  ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="radio"
                  name="theme-preference"
                  value={option.value}
                  checked={checked}
                  onChange={() => setThemePreference(option.value)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {option.label}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {option.helper}
                  </p>
                </div>
              </div>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
