-- ============================================================================
-- TAREAS_GT v2.0 — Migración y permisos de tabla `notes` (Post-it) para Supabase
-- Ejecuta este script completo en el SQL Editor de tu panel de Supabase.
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

-- Permisos explícitos de tabla para el rol authenticated (y service_role)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.notes to authenticated;
grant all on table public.notes to service_role;

-- Row Level Security (RLS) permitiendo gestión completa a usuarios autenticados
alter table public.notes enable row level security;

drop policy if exists "Authenticated users can manage notes" on public.notes;
create policy "Authenticated users can manage notes"
  on public.notes
  as permissive
  for all
  to authenticated
  using (true)
  with check (true);

-- Recargar caché de esquema de PostgREST
notify pgrst, 'reload schema';
