"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { WorkspaceIcon } from "@/components/ui/workspace-icon";

interface LoginFormProps {
  supabaseConfigured: boolean;
  initialAuthError: boolean;
}

export function LoginForm({
  supabaseConfigured,
  initialAuthError,
}: LoginFormProps) {
  const router = useRouter();
  const emailId = useId();
  const emailHintId = useId();
  const emailErrId = useId();
  const passwordId = useId();
  const passwordErrId = useId();
  const resetEmailId = useId();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(
    initialAuthError
      ? "Tautan autentikasi tidak valid atau telah kedaluwarsa. Silakan masuk kembali."
      : null
  );

  // Forgot password dialog state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const emailInvalid =
    touched.email && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));
  const passwordInvalid = touched.password && password.length < 6;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched({ email: true, password: true });
    setFormError(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Masukkan alamat email tim yang valid.");
      return;
    }
    if (password.length < 6) {
      setFormError("Password minimal terdiri dari 6 karakter.");
      return;
    }

    if (!supabaseConfigured) {
      setFormError(
        "Koneksi Supabase belum dikonfigurasi. Lengkapi .env.local terlebih dahulu sebelum masuk."
      );
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setFormError("Email atau password tidak sesuai, atau akun belum aktif.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setFormError("Gagal menghubungi layanan autentikasi. Periksa koneksi Anda.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetFeedback(null);

    if (!resetEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setResetFeedback({
        type: "error",
        text: "Masukkan alamat email terdaftar yang valid.",
      });
      return;
    }

    if (!supabaseConfigured) {
      setResetFeedback({
        type: "error",
        text: "Koneksi Supabase belum dikonfigurasi pada .env.local.",
      });
      return;
    }

    setResetLoading(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setResetFeedback({
          type: "error",
          text:
            json?.error?.message ??
            "Permintaan reset password belum dapat diproses saat ini.",
        });
        return;
      }
      setResetFeedback({
        type: "ok",
        text:
          json?.meta?.message ??
          "Jika email terdaftar dan aktif, tautan pemulihan password telah dikirim ke kotak masuk Anda.",
      });
    } catch {
      setResetFeedback({
        type: "error",
        text: "Terjadi gangguan jaringan saat mengirim permintaan pemulihan.",
      });
    } finally {
      setResetLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {!supabaseConfigured && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--status-warn-ink)] bg-[var(--status-warn-bg)] p-4 text-[var(--status-warn-ink)]"
        >
          <p className="text-xs font-bold tracking-wider uppercase">
            Menunggu Koneksi Supabase
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            Environment variable Supabase belum diisi. Untuk mengaktifkan login dan database:
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs">
            <li>
              Salin <code>.env.example</code> menjadi <code>.env.local</code> lalu isi{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
              <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>.
            </li>
            <li>
              Jalankan 12 migrasi SQL di <code>supabase/migrations/</code> ke project Supabase.
            </li>
            <li>
              Tambahkan akun tim pada Supabase Auth beserta profil perannya di{" "}
              <code>public.profiles</code>.
            </li>
          </ol>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[8px] border border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] p-3.5 text-xs font-medium text-[var(--status-danger-ink)]"
        >
          <WorkspaceIcon name="alert" size={16} className="mt-0.5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor={emailId}
            className="block text-sm font-semibold text-[var(--text-primary)]"
          >
            Email internal
          </label>
          <span
            id={emailHintId}
            className="mt-0.5 mb-1.5 block text-xs text-[var(--text-muted)]"
          >
            Gunakan email akun individual yang didaftarkan Head of Media (contoh: nama@domain.com)
          </span>
          <input
            id={emailId}
            name="email"
            type="email"
            required
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            placeholder="email@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
            aria-invalid={emailInvalid ? "true" : "false"}
            aria-describedby={emailInvalid ? `${emailHintId} ${emailErrId}` : emailHintId}
            className={`field-control ${emailInvalid ? "user-invalid-fallback" : ""}`}
          />
          <div id={emailErrId} className="field-error-msg">
            Error: Masukkan alamat email dalam format yang valid.
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label
              htmlFor={passwordId}
              className="block text-sm font-semibold text-[var(--text-primary)]"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => {
                setResetEmail(email);
                setResetFeedback(null);
                setResetOpen(true);
              }}
              className="inline-flex min-h-11 cursor-pointer items-center px-1 text-xs font-semibold text-[var(--brand-primary)] underline underline-offset-4 hover:opacity-80"
            >
              Lupa password?
            </button>
          </div>
          <div className="relative">
            <input
              id={passwordId}
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete="current-password"
              enterKeyHint="done"
              placeholder="Password akun Anda"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
              aria-invalid={passwordInvalid ? "true" : "false"}
              aria-describedby={passwordInvalid ? passwordErrId : undefined}
              className={`field-control pr-28 ${passwordInvalid ? "user-invalid-fallback" : ""}`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 inline-flex min-h-11 items-center justify-center rounded-r-[6px] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              {showPassword ? "Sembunyikan" : "Tampilkan"}
            </button>
          </div>
          {passwordInvalid && (
            <div id={passwordErrId} className="mt-1.5 text-xs font-medium text-[var(--status-danger-ink)]">
              Error: Password minimal 6 karakter.
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-11 w-full items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
        >
          {submitting ? "Memverifikasi sesi..." : "Masuk ke Workspace"}
        </button>
      </form>

      <p className="border-t border-[var(--border-default)] pt-4 text-xs text-[var(--text-muted)]">
        Akses privat internal tim DinarKR. Pendaftaran publik dinonaktifkan; pembuatan akun dilakukan oleh Head of Media.
      </p>

      <ModalDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Pemulihan Password"
        description="Masukkan email terdaftar Anda untuk menerima tautan pembuatan password baru ke kotak masuk email Anda."
      >
        <form onSubmit={handlePasswordReset} noValidate className="space-y-4">
          {resetFeedback && (
            <div
              role="alert"
              className={`rounded-[6px] border p-3 text-xs font-medium ${
                resetFeedback.type === "ok"
                  ? "border-[var(--status-ok-ink)] bg-[var(--status-ok-bg)] text-[var(--status-ok-ink)]"
                  : "border-[var(--status-danger-ink)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]"
              }`}
            >
              {resetFeedback.text}
            </div>
          )}

          <div>
            <label
              htmlFor={resetEmailId}
              className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]"
            >
              Email terdaftar
            </label>
            <input
              id={resetEmailId}
              type="email"
              required
              autoComplete="username"
              spellCheck={false}
              placeholder="email@example.com"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              className="field-control min-h-11"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[6px] border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={resetLoading}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[6px] bg-[var(--brand-primary)] px-4 text-sm font-bold text-[var(--brand-primary-ink)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resetLoading ? "Mengirim..." : "Kirim tautan pemulihan"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
