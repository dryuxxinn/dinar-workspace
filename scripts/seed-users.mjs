import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const defaultPassword = process.env.SEED_DEFAULT_PASSWORD;

if (!url || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local."
  );
  process.exit(1);
}

if (!defaultPassword || defaultPassword.length < 8) {
  console.error(
    "Set SEED_DEFAULT_PASSWORD (minimal 8 karakter) sebelum menjalankan script ini."
  );
  console.error(
    'Contoh PowerShell: $env:SEED_DEFAULT_PASSWORD="PasswordTim2026!"; node scripts/seed-users.mjs'
  );
  process.exit(1);
}

const TEAM_ACCOUNTS = [
  { full_name: "DinarKR", email: "head@dinarkr.internal", role: "head_of_media" },
  { full_name: "Hans", email: "hans@dinarkr.internal", role: "creative" },
  { full_name: "Alel", email: "alel@dinarkr.internal", role: "creative" },
  { full_name: "Salas", email: "salas@dinarkr.internal", role: "creative" },
  { full_name: "Salwa", email: "salwa@dinarkr.internal", role: "creative" },
  { full_name: "Ara", email: "ara@dinarkr.internal", role: "creative" },
];

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: existingList, error: listError } =
    await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });

  if (listError) {
    console.error("Gagal membaca daftar auth.users:", listError.message);
    process.exit(1);
  }

  const byEmail = new Map(
    (existingList.users ?? []).map((u) => [u.email?.toLowerCase(), u])
  );

  for (const member of TEAM_ACCOUNTS) {
    let authUser = byEmail.get(member.email.toLowerCase());

    if (!authUser) {
      const { data: created, error: createError } =
        await supabase.auth.admin.createUser({
          email: member.email,
          password: defaultPassword,
          email_confirm: true,
          user_metadata: { full_name: member.full_name },
        });

      if (createError || !created.user) {
        console.error(
          `Gagal membuat auth user ${member.email}:`,
          createError?.message
        );
        process.exit(1);
      }
      authUser = created.user;
      console.log(`Created Auth user: ${member.email}`);
    } else {
      console.log(`Auth user exists:  ${member.email}`);
    }

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: authUser.id,
        full_name: member.full_name,
        email: member.email,
        role: member.role,
        is_active: true,
      },
      { onConflict: "id" }
    );

    if (profileError) {
      console.error(
        `Gagal menyimpan profile ${member.email}:`,
        profileError.message
      );
      process.exit(1);
    }

    console.log(`Synced profile:    ${member.full_name} (${member.role})`);
  }

  console.log("\nSelesai! Semua akun tim siap digunakan untuk login di /login.");
}

main().catch((err) => {
  console.error("Unexpected seed error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
