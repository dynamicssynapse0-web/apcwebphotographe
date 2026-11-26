-- APC IMAGES — rubriques administrables + droits d'écriture des photographes.
--
-- À exécuter dans le SQL Editor Supabase. Idempotent.
-- Complète public_catalog_read.sql (ne le remplace pas).

-- ---------------------------------------------------------------------------
-- 1) Tables des rubriques
-- ---------------------------------------------------------------------------
create table if not exists public.rubrics (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  slug text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.rubric_subcategories (
  id uuid primary key default gen_random_uuid(),
  rubric_id uuid not null references public.rubrics(id) on delete cascade,
  label text not null,
  slug text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (rubric_id, label),
  unique (rubric_id, slug)
);

alter table public.rubrics enable row level security;
alter table public.rubric_subcategories enable row level security;

drop policy if exists "public_read_rubrics" on public.rubrics;
create policy "public_read_rubrics" on public.rubrics
  for select to anon, authenticated using (true);

drop policy if exists "public_read_subcategories" on public.rubric_subcategories;
create policy "public_read_subcategories" on public.rubric_subcategories
  for select to anon, authenticated using (true);

revoke all on public.rubrics from anon, authenticated;
revoke all on public.rubric_subcategories from anon, authenticated;
grant select on public.rubrics to anon, authenticated;
grant select on public.rubric_subcategories to anon, authenticated;
grant all on public.rubrics to service_role;
grant all on public.rubric_subcategories to service_role;

-- ---------------------------------------------------------------------------
-- 2) Données initiales (identiques à src/data/taxonomy.js)
-- ---------------------------------------------------------------------------
insert into public.rubrics (label, slug, sort_order) values
  ('Actualité', 'actualite', 1),
  ('Sport', 'sport', 2),
  ('Culture', 'culture', 3),
  ('Vie quotidienne', 'vie-quotidienne', 4),
  ('Tourisme', 'tourisme', 5),
  ('Économie', 'economie', 6)
on conflict (slug) do nothing;

insert into public.rubric_subcategories (rubric_id, label, slug, sort_order)
select r.id, s.label, s.slug, s.ord
from (values
  ('actualite', 'Politique', 'politique', 1),
  ('actualite', 'Élections', 'elections', 2),
  ('actualite', 'Société', 'societe', 3),
  ('actualite', 'Vie publique', 'vie-publique', 4),
  ('sport', 'Lions Indomptables', 'lions-indomptables', 1),
  ('sport', 'Elite One', 'elite-one', 2),
  ('sport', 'Stades', 'stades', 3),
  ('sport', 'Supporters', 'supporters', 4),
  ('culture', 'Ngondo', 'ngondo', 1),
  ('culture', 'Nguon', 'nguon', 2),
  ('culture', 'Chefferies', 'chefferies', 3),
  ('culture', 'Musique', 'musique', 4),
  ('culture', 'Festivals', 'festivals', 5),
  ('vie-quotidienne', 'Marchés', 'marches', 1),
  ('vie-quotidienne', 'Moto-taxi', 'moto-taxi', 2),
  ('vie-quotidienne', 'Port de Douala', 'port-de-douala', 3),
  ('vie-quotidienne', 'Écoles', 'ecoles', 4),
  ('tourisme', 'Kribi', 'kribi', 1),
  ('tourisme', 'Mont Fako', 'mont-fako', 2),
  ('tourisme', 'Waza', 'waza', 3),
  ('tourisme', 'Dja', 'dja', 4),
  ('tourisme', 'Chutes de la Lobé', 'chutes-de-la-lobe', 5),
  ('economie', 'Cacao', 'cacao', 1),
  ('economie', 'Café', 'cafe', 2),
  ('economie', 'Agriculture', 'agriculture', 3),
  ('economie', 'Port', 'port', 4),
  ('economie', 'Startups', 'startups', 5)
) as s(rubric_slug, label, slug, ord)
join public.rubrics r on r.slug = s.rubric_slug
on conflict (rubric_id, slug) do nothing;

-- ---------------------------------------------------------------------------
-- 3) Photos : lecture publique existante + gestion par le propriétaire
-- ---------------------------------------------------------------------------
alter table public.photos enable row level security;

drop policy if exists "photographers_select_own_photos" on public.photos;
create policy "photographers_select_own_photos" on public.photos
  for select to authenticated
  using (photographer_id = auth.uid());

drop policy if exists "photographers_insert_own_photos" on public.photos;
create policy "photographers_insert_own_photos" on public.photos
  for insert to authenticated
  with check (photographer_id = auth.uid() and status = 'published');

drop policy if exists "photographers_update_own_photos" on public.photos;
create policy "photographers_update_own_photos" on public.photos
  for update to authenticated
  using (photographer_id = auth.uid())
  with check (photographer_id = auth.uid());

drop policy if exists "photographers_delete_own_photos" on public.photos;
create policy "photographers_delete_own_photos" on public.photos
  for delete to authenticated
  using (photographer_id = auth.uid());

-- La policy SELECT publique de public_catalog_read.sql continues de couvrir
-- les photos publiées ; on n'ajoute que les droits d'écriture.
grant insert, update, delete on public.photos to authenticated;

-- ---------------------------------------------------------------------------
-- 4) Stockage : un photographe ne gère que ses propres dossiers
-- ---------------------------------------------------------------------------
drop policy if exists "photographers_upload_own_catalog_images" on storage.objects;
create policy "photographers_upload_own_catalog_images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'catalog-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photographers_update_own_catalog_images" on storage.objects;
create policy "photographers_update_own_catalog_images" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'catalog-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'catalog-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photographers_delete_own_catalog_images" on storage.objects;
create policy "photographers_delete_own_catalog_images" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'catalog-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
