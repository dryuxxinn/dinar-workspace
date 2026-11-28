import { AppError } from "@/lib/errors/app-error";

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("your-project-ref") &&
      !key.includes("your-supabase")
  );
}

export function getPublicSupabaseEnv(): { url: string; publishableKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !publishableKey || !isSupabaseConfigured()) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Konfigurasi Supabase belum diisi. Lengkapi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY pada .env.local.",
      503
    );
  }

  return { url, publishableKey };
}

export function getServiceRoleKey(): string {
  if (typeof window !== "undefined") {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY tidak boleh diakses di browser.");
  }

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || key.includes("your-supabase")) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi pada server.",
      503
    );
  }

  return key;
}
