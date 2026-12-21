-- ============================================================================
-- TAREAS_GT v2.0 — Tabla `public.projects` (Gestor de Proyectos) + RLS
-- Acceso exclusivo para Jefe de Servicio (`profiles.position_level = 'jefe_servicio'`)
-- y usuarios Administradores (`settings.admin_emails`).
-- Ejecuta este script completo en el SQL Editor del proyecto Supabase
-- (wdqvbpviqfumhrrnziyb) pulsando "Run".
-- ============================================================================

create table if not exists public.projects (
  id text primary key,
  code text not null default '',
  name text not null,
  description text not null default '',
  status text not null default 'planificacion',
  priority text not null default 'media',
  lead_name text not null default '',
  team_members jsonb not null default '[]'::jsonb,
  entity_code text not null default '',
  entity_name text not null default '',
  start_date text not null default '',
  target_date text not null default '',
  objectives jsonb not null default '[]'::jsonb,
  milestones jsonb not null default '[]'::jsonb,
  linked_item_ids jsonb not null default '[]'::jsonb,
  tracking_log jsonb not null default '[]'::jsonb,
  documents jsonb not null default '[]'::jsonb,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_status_updated
  on public.projects (status, updated_at desc);

create index if not exists idx_projects_entity
  on public.projects (entity_code);

-- 1. Asegurar columna `admin_emails` en `public.settings`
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

create or replace function public.can_access_projects()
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
      and exists (
        select 1
        from public.profiles pr
        where lower(trim(coalesce(pr.email, ''))) = (select email from me)
          and pr.position_level = 'jefe_servicio'
      )
    );
$$;

grant execute on function public.is_chat_admin() to authenticated, service_role;
grant execute on function public.can_access_projects() to authenticated, service_role;

-- 3. Permisos de esquema y tabla (RLS controla el acceso real)
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.projects to authenticated, service_role;

-- Activar RLS y limpiar políticas previas
alter table public.projects enable row level security;
alter table public.projects no force row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'projects'
  loop
    execute format('drop policy if exists %I on public.projects', pol.policyname);
  end loop;
end $$;

-- 4. Política RLS estricta: solo Jefe de Servicio y Administradores configurados
create policy "Projects accessible only to service chief or admins"
  on public.projects
  as permissive
  for all
  to authenticated
  using (
    public.can_access_projects()
  )
  with check (
    public.can_access_projects()
  );

-- Recargar caché de esquema de PostgREST
notify pgrst, 'reload schema';
