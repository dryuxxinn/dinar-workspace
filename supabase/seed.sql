-- Seed helper for DinarKR Media Workspace (Development / Local)
-- Step 1: Create the users in Supabase Dashboard -> Authentication -> Users -> Add user
--         (check "Auto Confirm User"), OR run `scripts/seed-users.mjs`.
-- Step 2: Run this SQL to sync all existing auth.users into public.profiles using their real UUIDs.

INSERT INTO public.profiles (id, full_name, email, role, is_active)
SELECT
  u.id,
  CASE lower(u.email)
    WHEN 'head@dinarkr.internal' THEN 'DinarKR'
    WHEN 'hans@dinarkr.internal' THEN 'Hans'
    WHEN 'alel@dinarkr.internal' THEN 'Alel'
    WHEN 'salas@dinarkr.internal' THEN 'Salas'
    WHEN 'salwa@dinarkr.internal' THEN 'Salwa'
    WHEN 'ara@dinarkr.internal' THEN 'Ara'
    ELSE initcap(split_part(u.email, '@', 1))
  END AS full_name,
  u.email,
  CASE
    WHEN lower(u.email) = 'head@dinarkr.internal' THEN 'head_of_media'
    ELSE 'creative'
  END AS role,
  true AS is_active
FROM auth.users u
WHERE u.email IS NOT NULL
ON CONFLICT (id) DO UPDATE
SET
  full_name = EXCLUDED.full_name,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  is_active = EXCLUDED.is_active;
