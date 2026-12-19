-- ============================================================================
-- TAREAS_GT v2.0 — Privacidad RLS por usuario para `public.notes`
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

create index if not exists idx_notes_author_lower
  on public.notes (lower(author));

-- 1. Asegurar columna `admin_emails` en `public.settings` (compartida con el Chat)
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

create or replace function public.can_access_note(p_author text)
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
        lower(trim(coalesce(p_author, ''))) = (select email from me)
        or exists (
          select 1
          from public.profiles pr
          where lower(trim(coalesce(pr.email, ''))) = (select email from me)
            and lower(trim(coalesce(pr.name, ''))) = lower(trim(coalesce(p_author, '')))
        )
      )
    );
$$;

grant execute on function public.is_chat_admin() to authenticated, service_role;
grant execute on function public.can_access_note(text) to authenticated, service_role;

-- 3. Conceder permisos de esquema y tabla (RLS controla qué filas ve cada usuario)
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.notes to authenticated, service_role;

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

-- 4. Políticas RLS estrictas por usuario + acceso completo para administradores:
--    - SELECT: cada usuario solo ve sus propias notas; el administrador ve todas.
create policy "Notes SELECT only owner or admin"
  on public.notes
  as permissive
  for select
  to authenticated
  using (
    public.can_access_note(author)
  );

--    - INSERT: solo puedes crear notas a tu propio nombre/correo (o si eres admin).
create policy "Notes INSERT own author or admin"
  on public.notes
  as permissive
  for insert
  to authenticated
  with check (
    public.is_chat_admin()
    or lower(trim(coalesce(author, ''))) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );

--    - UPDATE: solo puedes editar tus propias notas (o cualquier nota si eres admin).
create policy "Notes UPDATE only owner or admin"
  on public.notes
  as permissive
  for update
  to authenticated
  using (
    public.can_access_note(author)
  )
  with check (
    public.is_chat_admin()
    or lower(trim(coalesce(author, ''))) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );

--    - DELETE: solo puedes eliminar tus propias notas (o cualquier nota si eres admin).
create policy "Notes DELETE only owner or admin"
  on public.notes
  as permissive
  for delete
  to authenticated
  using (
    public.can_access_note(author)
  );

-- Recargar caché de esquema de PostgREST
notify pgrst, 'reload schema';
