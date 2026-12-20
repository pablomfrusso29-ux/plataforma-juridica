-- Voces del tesauro y voces de cada fuente de la biblioteca.
--
-- voces y fuente_voces ya existen en el Supabase del proyecto (cargadas
-- desde el tesauro de voces jurídicas, 515 voces). Acá se documenta su
-- esquema con "create table if not exists" y se agregan los permisos que usa
-- la app: lectura para cualquier usuario con sesión y, en fuente_voces,
-- cambio de estado solo para el rol editor (ver es_editor_biblioteca() en
-- 20261224010000_biblioteca_sumarios.sql).

create table if not exists public.voces (
  id integer primary key,
  codigo text not null unique,
  nombre text not null,
  materia text,
  nota_alcance text,
  sinonimos text[] not null default '{}',
  relacionadas text[] not null default '{}',
  padre_id integer references public.voces (id),
  activa boolean not null default true
);

create index if not exists voces_nombre_idx on public.voces (lower(nombre));

-- Qué voz tiene cada fuente. fuente_id es texto porque las fuentes viven en
-- tablas distintas: para 'referencia' es el id de biblioteca_referencias, para
-- 'articulo' el de biblioteca_articulos, para 'ccyc' el número de artículo.
-- Solo las voces 'validada' cuentan como voces de la fuente; mientras no haya
-- ninguna, la app muestra las 'sugerida' marcadas como sin revisar.
create table if not exists public.fuente_voces (
  id bigint generated always as identity primary key,
  fuente_tipo text not null check (fuente_tipo in ('norma', 'articulo', 'referencia', 'sumario', 'ccyc')),
  fuente_id text not null,
  voz_id integer not null references public.voces (id) on delete cascade,
  origen text not null check (origen in ('manual', 'ia', 'panel', 'automatica')),
  estado text not null default 'sugerida' check (estado in ('sugerida', 'validada', 'descartada')),
  puntaje numeric,
  validado_por uuid references auth.users (id),
  validado_el timestamptz,
  unique (fuente_tipo, fuente_id, voz_id)
);

create index if not exists fuente_voces_voz_idx on public.fuente_voces (voz_id, estado);
create index if not exists fuente_voces_fuente_idx on public.fuente_voces (fuente_tipo, fuente_id);

alter table public.voces enable row level security;
alter table public.fuente_voces enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'voces' and cmd = 'SELECT') then
    create policy voces_lectura on public.voces for select to authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'fuente_voces' and cmd = 'SELECT') then
    create policy fuente_voces_lectura on public.fuente_voces for select to authenticated using (true);
  end if;
end $$;

-- El editor revisa las sugeridas: valida, descarta o cambia la voz. Lo que
-- revisa queda firmado con su usuario y la hora.
drop policy if exists fuente_voces_revision_editor on public.fuente_voces;
create policy fuente_voces_revision_editor on public.fuente_voces
  for update to authenticated
  using ((select public.es_editor_biblioteca()))
  with check (
    (select public.es_editor_biblioteca())
    and (
      estado = 'sugerida'
      or (validado_por = (select auth.uid()) and validado_el is not null)
    )
  );

grant select on public.voces to authenticated;
grant select on public.fuente_voces to authenticated;
-- Solo estas columnas: el editor no cambia de qué fuente es ni su origen.
grant update (voz_id, estado, validado_por, validado_el) on public.fuente_voces to authenticated;
