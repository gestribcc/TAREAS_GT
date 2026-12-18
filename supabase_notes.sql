-- ============================================================================
-- TAREAS_GT v2.0 — Migración completa y reparación de permisos para `public.notes`
-- Ejecuta este script completo en el SQL Editor del proyecto Supabase
-- (wdqvbpviqfumhrrnziyb) pulsando "Run".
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

-- Conceder permisos de esquema y tabla (estándar Supabase; RLS controla el acceso)
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.notes to anon, authenticated, service_role;

-- Activar RLS y eliminar TODAS las políticas previas en `public.notes`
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

-- Permitir gestión completa a cualquier usuario autenticado
create policy "Authenticated users can manage notes"
  on public.notes
  as permissive
  for all
  to authenticated
  using (true)
  with check (true);

-- Recargar caché de esquema de PostgREST
notify pgrst, 'reload schema';

-- Verificación inmediata de permisos GRANT aplicados sobre `public.notes`
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'notes'
  and grantee in ('anon', 'authenticated', 'service_role')
order by grantee, privilege_type;
