-- Base de la plataforma: perfiles, expedientes, partes, movimientos,
-- adjuntos, notas y vencimientos.
--
-- Criterio de acceso de esta primera etapa: cada abogado ve y edita solo
-- lo suyo (user_id = auth.uid()). Los estudios con varios abogados se suman
-- más adelante con una tabla de equipos.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

create type public.tipo_expediente as enum ('judicial', 'administrativo');

create type public.estado_expediente as enum ('activo', 'archivado');

create type public.rol_parte as enum (
  'actora',
  'demandada',
  'tercero',
  'recurrente',
  'organismo',
  'otro'
);

create type public.tipo_movimiento as enum (
  'cedula',
  'providencia',
  'resolucion',
  'escrito_propio',
  'escrito_contraparte',
  'audiencia',
  'nota',
  'otro'
);

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Perfiles (uno por usuario de auth.users)
-- ---------------------------------------------------------------------------

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text,
  matricula text,
  -- Código de jurisdicción por defecto para expedientes nuevos.
  jurisdiccion text not null default 'tdf',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger perfiles_updated_at
  before update on public.perfiles
  for each row execute function public.set_updated_at();

-- Crea el perfil automáticamente al registrarse.
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, new.raw_user_meta_data ->> 'nombre');
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- ---------------------------------------------------------------------------
-- Expedientes
-- ---------------------------------------------------------------------------

create table public.expedientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  caratula text not null check (length(trim(caratula)) > 0),
  numero text,
  tipo public.tipo_expediente not null default 'judicial',
  -- Juzgado, tribunal u organismo administrativo donde tramita.
  organismo text,
  -- Fuero o materia (p. ej. "Contencioso administrativo").
  fuero text,
  jurisdiccion text not null default 'tdf',
  -- Rol de nuestro cliente en el expediente.
  rol_cliente public.rol_parte,
  estado public.estado_expediente not null default 'activo',
  fecha_inicio date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index expedientes_user_idx on public.expedientes (user_id, estado);

create trigger expedientes_updated_at
  before update on public.expedientes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Partes del expediente
-- ---------------------------------------------------------------------------

create table public.partes (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.expedientes (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (length(trim(nombre)) > 0),
  rol public.rol_parte not null,
  es_cliente boolean not null default false,
  -- Letrado, domicilio constituido u otros datos libres.
  detalle text,
  created_at timestamptz not null default now()
);

create index partes_expediente_idx on public.partes (expediente_id);

-- ---------------------------------------------------------------------------
-- Movimientos (historial del expediente)
-- ---------------------------------------------------------------------------

create table public.movimientos (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.expedientes (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha date not null default current_date,
  tipo public.tipo_movimiento not null default 'otro',
  titulo text not null check (length(trim(titulo)) > 0),
  descripcion text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index movimientos_expediente_idx on public.movimientos (expediente_id, fecha desc);

create trigger movimientos_updated_at
  before update on public.movimientos
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Adjuntos (archivos en Storage, bucket "adjuntos")
-- ---------------------------------------------------------------------------

create table public.adjuntos (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.expedientes (id) on delete cascade,
  movimiento_id uuid references public.movimientos (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Ruta dentro del bucket: <user_id>/<expediente_id>/<archivo>
  storage_path text not null unique,
  nombre text not null,
  mime text,
  tamano_bytes bigint,
  created_at timestamptz not null default now()
);

create index adjuntos_expediente_idx on public.adjuntos (expediente_id);

-- ---------------------------------------------------------------------------
-- Notas internas del expediente
-- ---------------------------------------------------------------------------

create table public.notas (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.expedientes (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  texto text not null check (length(trim(texto)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notas_expediente_idx on public.notas (expediente_id, created_at desc);

create trigger notas_updated_at
  before update on public.notas
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Vencimientos (agenda)
--
-- En esta etapa se cargan a mano. El motor de plazos (siguiente etapa)
-- completará origen = 'calculado', la cantidad de días, el tipo de días
-- y la norma que funda el cálculo.
-- ---------------------------------------------------------------------------

create table public.vencimientos (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.expedientes (id) on delete cascade,
  movimiento_id uuid references public.movimientos (id) on delete set null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (length(trim(titulo)) > 0),
  fecha date not null,
  origen text not null default 'manual' check (origen in ('manual', 'calculado')),
  plazo_dias integer check (plazo_dias is null or plazo_dias > 0),
  tipo_dias text check (tipo_dias is null or tipo_dias in ('habiles_judiciales', 'habiles_administrativos', 'corridos')),
  -- Norma que funda el plazo. Obligatoria cuando el vencimiento es calculado.
  norma text,
  cumplido boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vencimiento_calculado_con_norma
    check (origen = 'manual' or (norma is not null and length(trim(norma)) > 0))
);

create index vencimientos_agenda_idx on public.vencimientos (user_id, cumplido, fecha);
create index vencimientos_expediente_idx on public.vencimientos (expediente_id);

create trigger vencimientos_updated_at
  before update on public.vencimientos
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Integridad: lo que cuelga de un expediente pertenece al mismo usuario
-- que el expediente, y el movimiento referido es del mismo expediente.
-- ---------------------------------------------------------------------------

create or replace function public.es_mi_expediente(p_expediente_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.expedientes e
    where e.id = p_expediente_id and e.user_id = (select auth.uid())
  );
$$;

create or replace function public.movimiento_del_expediente(p_movimiento_id uuid, p_expediente_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select p_movimiento_id is null or exists (
    select 1 from public.movimientos m
    where m.id = p_movimiento_id and m.expediente_id = p_expediente_id
  );
$$;

-- ---------------------------------------------------------------------------
-- Seguridad por filas (RLS)
-- ---------------------------------------------------------------------------

alter table public.perfiles enable row level security;
alter table public.expedientes enable row level security;
alter table public.partes enable row level security;
alter table public.movimientos enable row level security;
alter table public.adjuntos enable row level security;
alter table public.notas enable row level security;
alter table public.vencimientos enable row level security;

create policy "perfil propio: ver" on public.perfiles
  for select to authenticated using (id = (select auth.uid()));
create policy "perfil propio: editar" on public.perfiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "expedientes propios" on public.expedientes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "partes propias" on public.partes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.es_mi_expediente(expediente_id));

create policy "movimientos propios" on public.movimientos
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.es_mi_expediente(expediente_id));

create policy "adjuntos propios" on public.adjuntos
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_expediente(expediente_id)
    and public.movimiento_del_expediente(movimiento_id, expediente_id)
    and storage_path like (select auth.uid())::text || '/' || expediente_id::text || '/%'
  );

create policy "notas propias" on public.notas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.es_mi_expediente(expediente_id));

create policy "vencimientos propios" on public.vencimientos
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_expediente(expediente_id)
    and public.movimiento_del_expediente(movimiento_id, expediente_id)
  );

-- ---------------------------------------------------------------------------
-- Storage: bucket privado para adjuntos. Cada usuario solo accede a su
-- carpeta (<user_id>/...).
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('adjuntos', 'adjuntos', false)
on conflict (id) do nothing;

create policy "adjuntos: carpeta propia (ver)" on storage.objects
  for select to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "adjuntos: carpeta propia (subir)" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "adjuntos: carpeta propia (borrar)" on storage.objects
  for delete to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = (select auth.uid())::text);
