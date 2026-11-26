-- APC IMAGES : lecture publique du catalogue.
--
-- Utile uniquement si SUPABASE_SERVICE_ROLE_KEY n'est pas définie sur le serveur
-- (l'API utilise alors la clé publique). Avec la clé service_role, ces policies
-- ne sont pas nécessaires : les routes /api/public/* contournent déjà les RLS.
--
-- À exécuter dans le SQL Editor Supabase. Idempotent.

-- 1) Photos : seules les photos publiées sont lisibles.
drop policy if exists "public_catalog_published_photos" on public.photos;
create policy "public_catalog_published_photos"
  on public.photos for select
  to anon, authenticated
  using (status = 'published');

revoke select on public.photos from anon, authenticated;
grant select (
  id, photographer_id, title, category, subcategory, city, country,
  taken_at, caption, tags, license_type, image_url, secondary_photos,
  status, created_at
) on public.photos to anon, authenticated;

-- 2) Profils : uniquement l'identité affichée sur les cartes.
drop policy if exists "public_catalog_author_names" on public.profiles;
create policy "public_catalog_author_names"
  on public.profiles for select
  to anon, authenticated
  using (true);

revoke select on public.profiles from anon, authenticated;
grant select (id, prenom, nom)
  on public.profiles to anon, authenticated;

-- 3) Candidatures approuvées : avatar public uniquement.
drop policy if exists "public_catalog_approved_avatars" on public.photographer_applications;
create policy "public_catalog_approved_avatars"
  on public.photographer_applications for select
  to anon, authenticated
  using (status = 'approved');

revoke select on public.photographer_applications from anon, authenticated;
grant select (user_id, first_name, last_name, profile_photo_url, status)
  on public.photographer_applications to anon, authenticated;
