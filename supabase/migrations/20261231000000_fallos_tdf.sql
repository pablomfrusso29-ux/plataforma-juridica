-- Índice propio de fallos de Tierra del Fuego.
--
-- Fuente: los fallos que el Poder Judicial publica en su sitio oficial
-- (decisión de Pablo del 21/12/2026). Por cada fallo se guarda la cita, el
-- enlace oficial, un sumario propio y voces del tesauro; el texto completo no
-- se copia. Lo carga solo el servidor (rol de servicio); todos los usuarios
-- con cuenta lo leen.

create type public.estado_fallo as enum ('pendiente', 'indexado', 'descartado', 'error');

create table public.fallos_tdf (
  id bigint generated always as identity primary key,
  url text not null unique check (url ~ '^https://(www\.)?justierradelfuego\.gov\.ar/'),
  titulo_archivo text,
  estado public.estado_fallo not null default 'pendiente',
  tribunal text,
  fecha date,
  caratula text,
  numero text,
  tipo_resolucion text,
  materia text,
  sumario text,
  voz_ids integer[] not null default '{}',
  modelo text,
  error text,
  indexado_at timestamptz,
  created_at timestamptz not null default now(),
  busqueda tsvector generated always as (
    to_tsvector('spanish', coalesce(caratula, '') || ' ' || coalesce(tribunal, '') || ' ' || coalesce(materia, '') || ' ' || coalesce(sumario, ''))
  ) stored
);

create index fallos_tdf_busqueda_idx on public.fallos_tdf using gin (busqueda);
create index fallos_tdf_voces_idx on public.fallos_tdf using gin (voz_ids);
create index fallos_tdf_fecha_idx on public.fallos_tdf (fecha desc);

alter table public.fallos_tdf enable row level security;

create policy "fallos indexados: ver" on public.fallos_tdf
  for select to authenticated using (estado = 'indexado');

grant select on public.fallos_tdf to authenticated;
grant select, insert, update, delete on public.fallos_tdf to service_role;
