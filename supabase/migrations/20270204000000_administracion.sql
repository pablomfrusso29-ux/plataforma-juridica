-- Panel de administración y respaldo físico.
--
-- Administrador: usuario con "administrador": true en app_metadata. Como el rol
-- editor, solo lo puede poner el servidor, nunca el propio usuario:
--   update auth.users
--   set raw_app_meta_data = raw_app_meta_data || '{"administrador": true}'
--   where email = '...';
-- Después hay que cerrar sesión y volver a entrar para que la app lo vea.
--
-- La copia la arma la función del servidor `respaldar`. Cada pedido queda
-- anotado en `respaldos`: quién, cuándo, cuánto pesó y si se comprobó.

create or replace function public.es_administrador()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'administrador', '') = 'true';
$$;

revoke execute on function public.es_administrador() from public, anon;
grant execute on function public.es_administrador() to authenticated, service_role;

create table public.respaldos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  iniciado_at timestamptz not null default now(),
  -- El permiso para seguir bajando datos se corta solo.
  vence_at timestamptz not null default now() + interval '3 hours',
  terminado_at timestamptz,
  bytes bigint check (bytes >= 0),
  filas bigint check (filas >= 0),
  archivos integer check (archivos >= 0),
  -- Archivos que no se pudieron bajar.
  faltantes integer not null default 0 check (faltantes >= 0),
  -- La copia guardada se volvió a abrir con la clave y se leyó entera.
  comprobado boolean not null default false
);

create index respaldos_iniciado_idx on public.respaldos (iniciado_at desc);

alter table public.respaldos enable row level security;

create policy "respaldos: ver, solo el administrador" on public.respaldos
  for select to authenticated using ((select public.es_administrador()));

-- Los anota solamente la función del servidor.
revoke all on public.respaldos from anon, authenticated;
grant select on public.respaldos to authenticated;
grant select, insert, update, delete on public.respaldos to service_role;
