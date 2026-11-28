import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { getPublicSupabaseEnv, getServiceRoleKey } from "@/lib/supabase/env";

/**
 * Privileged server-only Supabase admin client.
 * NEVER import this file into Client Components or browser bundles.
 */
export function createAdminSupabaseClient() {
  if (typeof window !== "undefined") {
    throw new Error("Admin Supabase client hanya boleh dijalankan di server.");
  }

  const { url } = getPublicSupabaseEnv();
  const serviceRoleKey = getServiceRoleKey();

  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
