-- APC : autoriser les rôles utilisés par la plateforme dans public.profiles.
-- À exécuter une fois dans le éditeur SQL Supabase (SQL Editor).

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('super_admin', 'admin', 'journaliste', 'photographer', 'user'));
