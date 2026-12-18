-- ============================================================================
-- TAREAS_GT v2.0 — Migración completa y reparación de permisos para `public.notes`
-- Ejecuta este script completo en el SQL Editor de tu panel de Supabase.
-- Elimina cualquier política previa/conflictiva en `public.notes`, concede
-- permisos al rol `authenticated` y crea una única política RLS permisiva.
-- ============================================================================

create table if not exists public.notes (
  id text primary key,
  title text not null default '',
  content text not null default '',
  color text not null default 'amarillo',
  pinned boolean not null default false,
  archived boolean not null default false,
  category text not null default 'general',
  entity_code text not null default '',
  entity_name text not null default '',
  author text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notes_pinned_position
  on public.notes (pinned desc, position asc, updated_at desc);

-- Asegurar permisos de esquema y tabla
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on table public.notes to authenticated;
grant all on table public.notes to service_role;

-- Activar RLS y eliminar TODAS las políticas previas (incluidas posibles políticas RESTRICTIVE)
alter table public.notes enable row level security;
alter table public.notes no force row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'notes'
  loop
    execute format('drop policy if exists %I on public.notes', pol.policyname);
  end loop;
end $$;

-- Crear política permisiva completa para cualquier usuario autenticado
create policy "Authenticated users can manage notes"
  on public.notes
  as permissive
  for all
  to authenticated
  using (true)
  with check (true);

-- Recargar caché de esquema de PostgREST
notify pgrst, 'reload schema';

-- Comprobación final: devuelve las políticas activas en `notes`
select tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('items', 'notes')
order by tablename, policyname;
