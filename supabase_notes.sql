-- ============================================================================
-- TAREAS_GT v2.0 — Migración de tabla `notes` (Notas tipo Post-it) para Supabase
-- Ejecuta este script en el SQL Editor de tu panel de Supabase para activar
-- la sincronización en la nube de las notas Post-it entre todos los dispositivos.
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

alter table public.notes enable row level security;

drop policy if exists "Authenticated users can manage notes" on public.notes;
create policy "Authenticated users can manage notes"
  on public.notes
  for all
  to authenticated
  using (true)
  with check (true);
