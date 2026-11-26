-- APC IMAGES — Hiérarchie des administrateurs.
--
-- super_admin : administrateur principal (voit tous les profils).
-- admin       : second administrateur (mêmes pouvoirs, mais ne voit pas le
--               profil du super_admin dans l'espace admin ni dans les API).
--
-- À exécuter dans le SQL Editor Supabase. Idempotent.

-- 1) Autoriser le nouveau rôle dans la contrainte.
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('super_admin', 'admin', 'journaliste', 'photographer', 'user'));

-- 2) Promouvoir l'administrateur existant en principal, une seule fois.
do $$
begin
  if not exists (select 1 from public.profiles where role = 'super_admin') then
    update public.profiles
       set role = 'super_admin'
     where role = 'admin'
       and id = (select min(id) from public.profiles where role = 'admin');
  end if;
end $$;

-- 3) Désigner le second administrateur.
--    Remplacez l'e-mail ci-dessous par celui du compte à promouvoir, puis
--    décommentez la ligne. Le compte doit déjà avoir un profil (inscription faite).
--
-- update public.profiles
--    set role = 'admin'
--  where lower(email) = 'second-admin@exemple.com';

-- Vérification :
-- select email, role from public.profiles where role in ('super_admin', 'admin') order by role;
