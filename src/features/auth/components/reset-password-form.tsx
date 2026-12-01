"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";

interface ResetPasswordFormProps {
  supabaseConfigured: boolean;
  initialHasSession: boolean;
  initialExpiredError: boolean;
}

export function ResetPasswordForm({
  supabaseConfigured,
  initialHasSession,
  initialExpiredError,
}: ResetPasswordFormProps) {
  const router = useRouter();
  const passwordId = useId();
  const confirmId = useId();
  const passwordErrId = useId();
  const confirmErrId = useId();

  const [sessionReady, setSessionReady] = useState(initialHasSession);
  const [checkingSession, setCheckingSession] = useState(
    supabaseConfigured && !initialHasSession && !initialExpiredError
  );
  const [expiredError, setExpiredError] = useState(initialExpiredError);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [touched, setTouched] = useState({ password: false, confirm: false });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successDone, setSuccessDone] = useState(false);

  // Support hash-fragment recovery links (#access_token=...&type=recovery) as fallback
  useEffect(() => {
    if (!supabaseConfigured || initialHasSession || initialExpiredError) {
      return;
    }

    let cancelled = false;
    const supabase = createBrowserSupabaseClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (
        (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") &&
        session?.user
      ) {
        setSessionReady(true);
        setExpiredError(false);
        setCheckingSession(false);
      }
    });

    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      if (data.session?.user) {
        setSessionReady(true);
        setExpiredError(false);
      } else {
        setExpiredError(true);
      }
      setCheckingSession(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [supabaseConfigured, initialHasSession, initialExpiredError]);

  const passwordInvalid = touched.password && password.length < 8;
  const confirmInvalid =
    touched.confirm && (confirmPassword.length === 0 || confirmPassword !== password);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched({ password: true, confirm: true });
    setErrorMsg(null);

    if (password.length < 8) {
      setErrorMsg("Password baru minimal terdiri dari 8 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Konfirmasi password tidak cocok dengan password baru.");
      return;
    }

    if (!supabaseConfigured) {
      setErrorMsg("Koneksi Supabase belum dikonfigurasi pada server.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        setErrorMsg(
          error.message.toLowerCase().includes("same password")
            ? "Password baru tidak boleh sama dengan password sebelumnya."
            : "Gagal memperbarui password. Tautan pemulihan mungkin sudah kedaluwarsa."
        );
        return;
      }

      setSuccessDone(true);
      setPassword("");
      setConfirmPassword("");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat menyimpan password baru.");
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <div
        role="status"
        className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-muted)]"
      >
        Memverifikasi tautan pemulihan password...
      </div>
    );
  }

  if (successDone) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="rounded-[8px] border border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] p-4 text-sm text-[var(--status-ok-ink)]"
        >
          <p className="font-bold">Password berhasil diperbarui</p>
          <p className="mt-1 text-xs leading-relaxed">
            Password baru Anda sudah aktif dan sesi Anda telah terverifikasi. Anda bisa langsung masuk ke workspace sekarang.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href="/dashboard"
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)]"
          >
            Masuk ke Workspace
          </Link>
          <Link
            href="/login"
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Ke halaman Login
          </Link>
        </div>
      </div>
    );
  }

  if (!sessionReady || expiredError) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[8px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] p-4 text-xs text-[var(--status-danger-ink)]"
        >
          <WorkspaceIcon name="alert" size={16} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">
              Tautan pemulihan tidak valid atau sudah kedaluwarsa
            </p>
            <p className="mt-1 leading-relaxed">
              Tautan reset password hanya berlaku sekali pakai. Silakan kembali ke halaman login lalu klik &ldquo;Lupa password?&rdquo; untuk mengirim tautan pemulihan baru.
            </p>
          </div>
        </div>

        <Link
          href="/login"
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)]"
        >
          Kembali ke halaman Login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[8px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] p-3.5 text-xs font-medium text-[var(--status-danger-ink)]"
        >
          <WorkspaceIcon name="alert" size={16} className="mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <label
          htmlFor={passwordId}
          className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
        >
          Password baru
        </label>
        <p className="mb-1.5 text-xs text-[var(--text-muted)]">
          Gunakan minimal 8 karakter kombinasi huruf dan angka.
        </p>
        <div className="relative">
          <input
            id={passwordId}
            name="new-password"
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            autoComplete="new-password"
            enterKeyHint="next"
            placeholder="Minimal 8 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
            aria-invalid={passwordInvalid ? "true" : "false"}
            aria-describedby={passwordInvalid ? passwordErrId : undefined}
            className={`field-control min-h-11 pr-28 ${
              passwordInvalid ? "user-invalid-fallback" : ""
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-r-[6px] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            {showPassword ? "Sembunyikan" : "Tampilkan"}
          </button>
        </div>
        {passwordInvalid && (
          <div
            id={passwordErrId}
            className="mt-1.5 text-xs font-medium text-[var(--status-danger-ink)]"
          >
            Error: Password baru minimal 8 karakter.
          </div>
        )}
      </div>

      <div>
        <label
          htmlFor={confirmId}
          className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]"
        >
          Konfirmasi password baru
        </label>
        <div className="relative">
          <input
            id={confirmId}
            name="confirm-password"
            type={showConfirm ? "text" : "password"}
            required
            minLength={8}
            autoComplete="new-password"
            enterKeyHint="done"
            placeholder="Ketik ulang password baru"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, confirm: true }))}
            aria-invalid={confirmInvalid ? "true" : "false"}
            aria-describedby={confirmInvalid ? confirmErrId : undefined}
            className={`field-control min-h-11 pr-28 ${
              confirmInvalid ? "user-invalid-fallback" : ""
            }`}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((prev) => !prev)}
            aria-pressed={showConfirm}
            className="absolute inset-y-0 right-0 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-r-[6px] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            {showConfirm ? "Sembunyikan" : "Tampilkan"}
          </button>
        </div>
        {confirmInvalid && (
          <div
            id={confirmErrId}
            className="mt-1.5 text-xs font-medium text-[var(--status-danger-ink)]"
          >
            Error: Konfirmasi password harus sama dengan password baru.
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] transition-colors hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Menyimpan password..." : "Simpan password baru"}
      </button>

      <div className="border-t border-[var(--border-default)] pt-3 text-center">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center text-xs font-semibold text-[var(--text-muted)] underline underline-offset-4 hover:text-[var(--text-primary)]"
        >
          Kembali ke halaman Login
        </Link>
      </div>
    </form>
  );
}
