import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "recovery",
  "invite",
  "magiclink",
  "signup",
  "email_change",
  "email",
]);

function resolveSafeNext(rawNext: string | null, otpType: EmailOtpType | null): string {
  if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")) {
    return rawNext;
  }
  return otpType === "recovery" ? "/reset-password" : "/dashboard";
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const rawType = requestUrl.searchParams.get("type");
  const otpType =
    rawType && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)
      ? (rawType as EmailOtpType)
      : null;
  const safeNext = resolveSafeNext(requestUrl.searchParams.get("next"), otpType);

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      new URL("/login?setup=required", requestUrl.origin)
    );
  }

  const supabase = await createServerSupabaseClient();

  if (tokenHash && otpType) {
    const { error } = await supabase.auth.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
    }
    if (otpType === "recovery") {
      return NextResponse.redirect(
        new URL("/reset-password?error=expired", requestUrl.origin)
      );
    }
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
    }
    if (safeNext.startsWith("/reset-password")) {
      return NextResponse.redirect(
        new URL("/reset-password?error=expired", requestUrl.origin)
      );
    }
  }

  return NextResponse.redirect(
    new URL("/login?error=auth_callback_failed", requestUrl.origin)
  );
}
