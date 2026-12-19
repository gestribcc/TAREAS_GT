-- ============================================================================
-- TAREAS_GT v2.0 — Tabla `public.chat_messages` para Chat tipo WhatsApp
-- Ejecuta este script completo en el SQL Editor del proyecto Supabase
-- (wdqvbpviqfumhrrnziyb) pulsando "Run".
-- ============================================================================

create table if not exists public.chat_messages (
  id text primary key,
  thread_key text not null,
  sender_name text not null,
  sender_email text not null default '',
  recipient_name text not null,
  recipient_email text not null default '',
  item_id text default null,
  item_code text not null default '',
  item_title text not null default '',
  body text not null,
  read_at timestamptz default null,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_thread_created
  on public.chat_messages (thread_key, created_at asc);

create index if not exists idx_chat_messages_item
  on public.chat_messages (item_id, created_at asc);

create index if not exists idx_chat_messages_recipient_unread
  on public.chat_messages (recipient_name, read_at);

-- Conceder permisos de esquema y tabla (estándar Supabase; RLS controla el acceso)
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.chat_messages to anon, authenticated, service_role;

-- Activar RLS y limpiar políticas previas
alter table public.chat_messages enable row level security;
alter table public.chat_messages no force row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'chat_messages'
  loop
    execute format('drop policy if exists %I on public.chat_messages', pol.policyname);
  end loop;
end $$;

-- Permitir gestión completa del chat a cualquier usuario autenticado del equipo
create policy "Authenticated users can manage chat_messages"
  on public.chat_messages
  as permissive
  for all
  to authenticated
  using (true)
  with check (true);

-- Activar Supabase Realtime para recibir mensajes en tiempo real (seguro si ya está añadido)
do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception
  when duplicate_object then null;
  when others then null;
end $$;

-- Recargar caché de esquema de PostgREST
notify pgrst, 'reload schema';
