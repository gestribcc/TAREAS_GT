-- ============================================================================
-- TAREAS_GT v2.0 — Tabla `public.chat_messages` + Privacidad RLS por usuario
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

create index if not exists idx_chat_messages_emails
  on public.chat_messages (lower(sender_email), lower(recipient_email));

-- 1. Añadir lista de correos administradores en la tabla `public.settings`
alter table public.settings
  add column if not exists admin_emails text[] not null default '{}';

-- 2. Funciones auxiliares de autorización (SECURITY DEFINER para evaluar RLS sin recursión)
create or replace function public.is_chat_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.settings s,
         unnest(coalesce(s.admin_emails, '{}'::text[])) as admin_mail
    where s.id = 1
      and nullif(lower(trim(admin_mail)), '') is not null
      and lower(trim(admin_mail)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );
$$;

create or replace function public.can_access_chat_message(
  p_sender_email text,
  p_recipient_email text,
  p_sender_name text,
  p_recipient_name text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select lower(trim(coalesce(auth.jwt() ->> 'email', ''))) as email
  )
  select
    public.is_chat_admin()
    or (
      (select email from me) <> ''
      and (
        lower(trim(coalesce(p_sender_email, ''))) = (select email from me)
        or lower(trim(coalesce(p_recipient_email, ''))) = (select email from me)
        or exists (
          select 1
          from public.profiles pr
          where lower(trim(coalesce(pr.email, ''))) = (select email from me)
            and (
              lower(trim(coalesce(pr.name, ''))) = lower(trim(coalesce(p_sender_name, '')))
              or lower(trim(coalesce(pr.name, ''))) = lower(trim(coalesce(p_recipient_name, '')))
            )
        )
      )
    );
$$;

grant execute on function public.is_chat_admin() to authenticated, service_role;
grant execute on function public.can_access_chat_message(text, text, text, text) to authenticated, service_role;

-- 3. Proteger modificaciones de `settings.admin_emails`:
--    - Si aún no hay administradores configurados, cualquier usuario autenticado puede configurar el primero.
--    - Una vez exista al menos un administrador, solo un administrador puede modificar `admin_emails`.
create or replace function public.guard_settings_admin_emails()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;

  if new.admin_emails is distinct from old.admin_emails then
    if coalesce(array_length(old.admin_emails, 1), 0) > 0 and not public.is_chat_admin() then
      raise exception 'Solo un usuario administrador configurado puede modificar la lista de administradores.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_settings_admin_emails on public.settings;
create trigger trg_guard_settings_admin_emails
  before update on public.settings
  for each row
  execute function public.guard_settings_admin_emails();

-- 4. Conceder permisos de esquema y tabla (RLS controla quién ve cada fila)
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.chat_messages to authenticated, service_role;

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

-- 5. Políticas RLS estrictas:
--    - SELECT: administradores ven todos los chats; resto de usuarios solo ven los chats donde intervienen.
create policy "Chat SELECT only participants or admin"
  on public.chat_messages
  as permissive
  for select
  to authenticated
  using (
    public.can_access_chat_message(sender_email, recipient_email, sender_name, recipient_name)
  );

--    - INSERT: solo puedes enviar mensajes con tu propio correo (o si eres admin).
create policy "Chat INSERT own sender or admin"
  on public.chat_messages
  as permissive
  for insert
  to authenticated
  with check (
    public.is_chat_admin()
    or lower(trim(coalesce(sender_email, ''))) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );

--    - UPDATE (marcar como leído): solo participantes del mensaje o admin.
create policy "Chat UPDATE only participants or admin"
  on public.chat_messages
  as permissive
  for update
  to authenticated
  using (
    public.can_access_chat_message(sender_email, recipient_email, sender_name, recipient_name)
  )
  with check (
    public.can_access_chat_message(sender_email, recipient_email, sender_name, recipient_name)
  );

--    - DELETE: solo el emisor del mensaje o un administrador.
create policy "Chat DELETE only sender or admin"
  on public.chat_messages
  as permissive
  for delete
  to authenticated
  using (
    public.is_chat_admin()
    or lower(trim(coalesce(sender_email, ''))) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );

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
