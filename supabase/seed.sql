-- Seed data template for DinarKR Media Workspace (Development / Local only)
-- Prerequisites: Create matching accounts in Supabase Auth first (or via Admin API),
-- then replace the UUID placeholders below with actual auth.users IDs before running.

-- Example profiles matching the DinarKR Media Workspace team:
-- INSERT INTO public.profiles (id, full_name, email, role, is_active) VALUES
--   ('00000000-0000-0000-0000-000000000001', 'DinarKR', 'head@dinarkr.internal', 'head_of_media', true),
--   ('00000000-0000-0000-0000-000000000002', 'Hans',    'hans@dinarkr.internal', 'creative', true),
--   ('00000000-0000-0000-0000-000000000003', 'Alel',    'alel@dinarkr.internal', 'creative', true),
--   ('00000000-0000-0000-0000-000000000004', 'Salas',   'salas@dinarkr.internal', 'creative', true),
--   ('00000000-0000-0000-0000-000000000005', 'Salwa',   'salwa@dinarkr.internal', 'creative', true),
--   ('00000000-0000-0000-0000-000000000006', 'Ara',     'ara@dinarkr.internal', 'creative', true)
-- ON CONFLICT (id) DO NOTHING;

-- Note: For local Supabase development with Docker, you can also run the provided
-- admin bootstrap script or create users in Supabase Studio (http://localhost:54323)
-- and insert their corresponding profiles with role 'head_of_media' or 'creative'.
