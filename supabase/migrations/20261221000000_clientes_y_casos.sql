-- Rediseño: el eje pasa a ser el cliente (persona o empresa) y sus casos.
--
--   cliente ──< caso ──< expediente (opcional, cuando hay juicio o trámite)
--
-- Un caso nace en la primera consulta, aunque todavía no haya expediente, y
-- avanza por etapas: consulta, negociación, mediación, juicio o trámite y
-- cerrado (con su resultado: acuerdo, sentencia, desistimiento, etc.).
-- Las entrevistas, audios del cliente, notas y vencimientos cuelgan del caso;
-- si además se refieren a un expediente concreto, lo indican.
--
-- También deja lista la biblioteca jurídica: fuentes (normas, fallos,
-- dictámenes, doctrina) con su enlace a la fuente pública, que después citan
-- los análisis de cada caso.
--
-- Los datos ya cargados se pasan solos: cada expediente se convierte en un
-- caso en etapa "juicio o trámite" (o cerrado, si estaba archivado), cuyo
-- cliente sale de la parte marcada como "nuestro cliente".

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

create type public.tipo_cliente as enum ('persona', 'empresa');

create type public.etapa_caso as enum ('consulta', 'negociacion', 'mediacion', 'tramite', 'cerrado');

create type public.resultado_caso as enum (
  'acuerdo',
  'acuerdo_mediacion',
  'sentencia',
  'resolucion_administrativa',
  'desistimiento',
  'sin_avance',
  'otro'
);

create type public.tipo_fuente as enum ('norma', 'fallo', 'dictamen', 'doctrina', 'otro');

-- Audio que manda el cliente (por ejemplo, por WhatsApp) contando su problema.
alter type public.tipo_audio_entrevista add value if not exists 'audio_cliente';

-- ---------------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------------

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo public.tipo_cliente not null default 'persona',
  -- Nombre y apellido, o razón social.
  nombre text not null check (length(trim(nombre)) > 0),
  -- DNI o CUIT.
  documento text,
  telefono text,
  email text,
  domicilio text,
  -- Para empresas: con quién se habla (gerente, encargado de RR. HH., etc.).
  contacto text,
  observaciones text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index clientes_user_idx on public.clientes (user_id, nombre);

create trigger clientes_updated_at
  before update on public.clientes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Casos
-- ---------------------------------------------------------------------------

create table public.casos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  titulo text not null check (length(trim(titulo)) > 0),
  -- Materia o fuero (p. ej. "Laboral", "Contencioso administrativo").
  materia text,
  -- Contra quién o frente a quién (texto libre; las partes formales van en el expediente).
  contraparte text,
  descripcion text,
  etapa public.etapa_caso not null default 'consulta',
  resultado public.resultado_caso,
  resultado_detalle text,
  fecha_inicio date not null default current_date,
  fecha_cierre date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- El resultado solo tiene sentido en un caso cerrado.
  constraint caso_resultado_solo_cerrado check (etapa = 'cerrado' or resultado is null)
);

create index casos_cliente_idx on public.casos (cliente_id, etapa);
create index casos_user_idx on public.casos (user_id, etapa, updated_at desc);

create trigger casos_updated_at
  before update on public.casos
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Lo que ya existía pasa a colgar del caso
-- ---------------------------------------------------------------------------

alter table public.expedientes add column caso_id uuid references public.casos (id) on delete cascade;
alter table public.notas add column caso_id uuid references public.casos (id) on delete cascade;
alter table public.vencimientos add column caso_id uuid references public.casos (id) on delete cascade;
alter table public.entrevistas add column caso_id uuid references public.casos (id) on delete cascade;

-- Notas, vencimientos y entrevistas pueden ser del caso sin expediente.
alter table public.notas alter column expediente_id drop not null;
alter table public.vencimientos alter column expediente_id drop not null;
alter table public.entrevistas alter column expediente_id drop not null;

-- ---------------------------------------------------------------------------
-- Pase de los datos cargados
-- ---------------------------------------------------------------------------

create temporary table _pase as
select
  e.id as expediente_id,
  e.user_id,
  e.caratula,
  e.fuero,
  e.estado,
  coalesce(e.fecha_inicio, e.created_at::date) as fecha_inicio,
  (
    select trim(p.nombre)
    from public.partes p
    where p.expediente_id = e.id and p.es_cliente
    order by p.created_at
    limit 1
  ) as nombre_cliente,
  null::uuid as cliente_id,
  gen_random_uuid() as caso_id
from public.expedientes e;

-- Un cliente por nombre (sin distinguir mayúsculas) y por abogado.
insert into public.clientes (user_id, nombre)
select distinct on (user_id, lower(nombre_cliente)) user_id, nombre_cliente
from _pase
where nombre_cliente is not null
order by user_id, lower(nombre_cliente);

update _pase p
set cliente_id = c.id
from public.clientes c
where p.nombre_cliente is not null
  and c.user_id = p.user_id
  and lower(c.nombre) = lower(p.nombre_cliente);

-- Expedientes sin parte marcada como cliente: un cliente a completar por cada uno.
update _pase set cliente_id = gen_random_uuid() where cliente_id is null;

insert into public.clientes (id, user_id, nombre, observaciones)
select cliente_id, user_id, 'Cliente a identificar (' || caratula || ')',
       'Creado al pasar los expedientes al nuevo esquema: completá el nombre real.'
from _pase
where nombre_cliente is null;

insert into public.casos (id, user_id, cliente_id, titulo, materia, etapa, fecha_inicio)
select caso_id, user_id, cliente_id, caratula, fuero,
       case when estado = 'archivado' then 'cerrado'::public.etapa_caso else 'tramite'::public.etapa_caso end,
       fecha_inicio
from _pase;

update public.expedientes e set caso_id = p.caso_id from _pase p where p.expediente_id = e.id;
update public.notas n set caso_id = e.caso_id from public.expedientes e where e.id = n.expediente_id;
update public.vencimientos v set caso_id = e.caso_id from public.expedientes e where e.id = v.expediente_id;
update public.entrevistas en set caso_id = e.caso_id from public.expedientes e where e.id = en.expediente_id;

drop table _pase;

-- Notas y entrevistas quedan en el caso: si se borra un expediente, no se
-- pierden. (Los vencimientos de un expediente sí se van con él.)
update public.notas set expediente_id = null where expediente_id is not null;
update public.entrevistas set expediente_id = null where expediente_id is not null;
alter table public.notas drop constraint notas_expediente_id_fkey;
alter table public.notas add constraint notas_expediente_id_fkey
  foreign key (expediente_id) references public.expedientes (id) on delete set null;
alter table public.entrevistas drop constraint entrevistas_expediente_id_fkey;
alter table public.entrevistas add constraint entrevistas_expediente_id_fkey
  foreign key (expediente_id) references public.expedientes (id) on delete set null;

alter table public.expedientes alter column caso_id set not null;
alter table public.notas alter column caso_id set not null;
alter table public.vencimientos alter column caso_id set not null;
alter table public.entrevistas alter column caso_id set not null;

create index expedientes_caso_idx on public.expedientes (caso_id);
create index notas_caso_idx on public.notas (caso_id, created_at desc);
create index vencimientos_caso_idx on public.vencimientos (caso_id);
create index entrevistas_caso_idx on public.entrevistas (caso_id, fecha_entrevista desc);

-- Si un expediente pasa a otro caso, lo que cuelga de él lo acompaña.
-- Corre con permisos del dueño de la base porque la app no puede cambiar
-- el caso de una entrevista; solo toca filas de ese expediente, que la
-- política de expedientes ya verificó como propio y movido a un caso propio.
create or replace function public.mover_con_expediente()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notas set caso_id = new.caso_id where expediente_id = new.id;
  update public.vencimientos set caso_id = new.caso_id where expediente_id = new.id;
  update public.entrevistas set caso_id = new.caso_id where expediente_id = new.id;
  return new;
end;
$$;

create trigger expedientes_mover_caso
  after update of caso_id on public.expedientes
  for each row when (old.caso_id is distinct from new.caso_id)
  execute function public.mover_con_expediente();

-- ---------------------------------------------------------------------------
-- Biblioteca jurídica
--
-- Cada fuente se guarda con su enlace a la fuente pública. "verificada"
-- la marca el abogado cuando cotejó el texto en la fuente oficial; los
-- análisis solo citan fuentes con enlace.
-- ---------------------------------------------------------------------------

create table public.fuentes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo public.tipo_fuente not null,
  titulo text not null check (length(trim(titulo)) > 0),
  -- Tribunal, organismo emisor o autor.
  organismo text,
  jurisdiccion text,
  fecha date,
  -- Número de ley, de expediente o de dictamen; tomo y folio; etc.
  identificador text,
  url text not null check (url ~* '^https?://'),
  sumario text,
  texto text,
  -- Voces del tesauro.
  voces text[] not null default '{}',
  verificada boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index fuentes_user_idx on public.fuentes (user_id, tipo);
create index fuentes_voces_idx on public.fuentes using gin (voces);

create trigger fuentes_updated_at
  before update on public.fuentes
  for each row execute function public.set_updated_at();

-- Fuentes vinculadas a un caso (las que se citan o se tienen en cuenta).
create table public.caso_fuentes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  caso_id uuid not null references public.casos (id) on delete cascade,
  fuente_id uuid not null references public.fuentes (id) on delete cascade,
  nota text,
  created_at timestamptz not null default now(),
  unique (caso_id, fuente_id)
);

create index caso_fuentes_caso_idx on public.caso_fuentes (caso_id);

-- ---------------------------------------------------------------------------
-- Integridad
-- ---------------------------------------------------------------------------

create or replace function public.es_mi_cliente(p_cliente_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.clientes c
    where c.id = p_cliente_id and c.user_id = (select auth.uid())
  );
$$;

create or replace function public.es_mi_caso(p_caso_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.casos c
    where c.id = p_caso_id and c.user_id = (select auth.uid())
  );
$$;

create or replace function public.es_mi_fuente(p_fuente_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.fuentes f
    where f.id = p_fuente_id and f.user_id = (select auth.uid())
  );
$$;

-- El expediente (si se indica) pertenece al caso.
create or replace function public.expediente_del_caso(p_expediente_id uuid, p_caso_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select p_expediente_id is null or exists (
    select 1 from public.expedientes e
    where e.id = p_expediente_id and e.caso_id = p_caso_id
  );
$$;

-- ---------------------------------------------------------------------------
-- Seguridad por filas
-- ---------------------------------------------------------------------------

alter table public.clientes enable row level security;
alter table public.casos enable row level security;
alter table public.fuentes enable row level security;
alter table public.caso_fuentes enable row level security;

create policy "clientes propios" on public.clientes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "casos propios" on public.casos
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.es_mi_cliente(cliente_id));

create policy "fuentes propias" on public.fuentes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "fuentes del caso propias" on public.caso_fuentes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_caso(caso_id)
    and public.es_mi_fuente(fuente_id)
  );

drop policy "expedientes propios" on public.expedientes;
create policy "expedientes propios" on public.expedientes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.es_mi_caso(caso_id));

drop policy "notas propias" on public.notas;
create policy "notas propias" on public.notas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_caso(caso_id)
    and public.expediente_del_caso(expediente_id, caso_id)
  );

drop policy "vencimientos propios" on public.vencimientos;
create policy "vencimientos propios" on public.vencimientos
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_caso(caso_id)
    and public.expediente_del_caso(expediente_id, caso_id)
    and public.movimiento_del_expediente(movimiento_id, expediente_id)
  );

-- La carpeta del audio sigue siendo la del usuario (<user_id>/...); la
-- subcarpeta es la del caso en los audios nuevos y la del expediente en los
-- que ya estaban.
drop policy "entrevistas propias" on public.entrevistas;
create policy "entrevistas propias" on public.entrevistas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_caso(caso_id)
    and public.expediente_del_caso(expediente_id, caso_id)
    and storage_path like (select auth.uid())::text || '/%'
  );

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

grant select, insert, update, delete on
  public.clientes,
  public.casos,
  public.fuentes,
  public.caso_fuentes
to authenticated;

grant insert (caso_id) on public.entrevistas to authenticated;

grant execute on function public.es_mi_cliente(uuid) to authenticated;
grant execute on function public.es_mi_caso(uuid) to authenticated;
grant execute on function public.es_mi_fuente(uuid) to authenticated;
grant execute on function public.expediente_del_caso(uuid, uuid) to authenticated;
