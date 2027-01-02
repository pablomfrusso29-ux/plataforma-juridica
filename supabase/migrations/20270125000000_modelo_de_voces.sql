-- Modelo del sistema de voces: materias, voces, cuestiones y criterios, con
-- versiones, estados, historial y publicación por materia.
--
-- La app sigue leyendo «voces» (activa) y «fuente_voces» (estado). Esas dos
-- columnas pasan a calcularse acá: mientras una materia está en transición se
-- ve lo sugerido, como hasta ahora; al cerrarla, solo lo publicado.

-- 1. Estados y transiciones -------------------------------------------------
create type public.estado_registro as enum
  ('borrador','propuesto','en_revision','observado','validado','publicado','suspendido','obsoleto');

create table public.transiciones_estado (
  desde public.estado_registro not null,
  hacia public.estado_registro not null,
  solo_responsable boolean not null,
  primary key (desde, hacia)
);
insert into public.transiciones_estado values
  ('borrador','propuesto',false), ('borrador','obsoleto',true),
  ('propuesto','en_revision',false), ('propuesto','obsoleto',true),
  ('en_revision','observado',false), ('en_revision','validado',true), ('en_revision','obsoleto',true),
  ('observado','propuesto',false), ('observado','obsoleto',true),
  ('validado','publicado',true), ('validado','observado',true), ('validado','obsoleto',true),
  ('publicado','suspendido',true), ('publicado','obsoleto',true),
  ('suspendido','publicado',true), ('suspendido','observado',true), ('suspendido','obsoleto',true);

-- 2. Lotes ------------------------------------------------------------------
create table public.lotes_revision (
  id text primary key,
  etapa smallint not null check (etapa between 3 and 9),
  materia_id integer,
  muestra_cada_100 integer not null default 10 check (muestra_cada_100 between 1 and 100),
  errores_para_rehacer integer not null default 2,
  estado text not null default 'abierto' check (estado in ('abierto','aprobado','rehacer')),
  creado_el timestamptz not null default now()
);
create table public.lote_registros (
  lote_id text not null references public.lotes_revision,
  tabla text not null, registro_id bigint not null,
  dudoso boolean not null default false,
  en_muestra boolean not null default false,
  correcto boolean,                      -- lo que respondió el responsable
  primary key (lote_id, tabla, registro_id)
);

-- 3. Historial: solo se agrega ----------------------------------------------
create table public.historial_registros (
  id bigint generated always as identity primary key,
  tabla text not null, registro_id bigint not null,
  detalle jsonb,                           -- valor anterior, si cambió el contenido
  desde public.estado_registro, hacia public.estado_registro not null,
  por_ia boolean not null, responsable uuid references auth.users,
  forma text check (forma in ('individual','por_lote','por_muestra')),
  lote_id text references public.lotes_revision,
  fundamento text not null check (btrim(fundamento) <> ''),
  creado_el timestamptz not null default now(),
  check (por_ia or responsable is not null)
);
create function public.no_se_toca() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Este registro no se modifica ni se borra (%).', tg_table_name using errcode = '23001'; end $$;
create trigger historial_fijo before update or delete on public.historial_registros
  for each row execute function public.no_se_toca();
create trigger voces_no_se_borran before delete on public.voces
  for each row execute function public.no_se_toca();

-- 4. Materias ---------------------------------------------------------------
create table public.materias (
  id integer generated always as identity primary key,
  modo text not null default 'transicion' check (modo in ('transicion','solo_publicado')),
  voz_anterior_id integer unique references public.voces,
  -- Palabras de la materia de un caso que llevan a esta materia del tesauro.
  patron text
);
alter table public.lotes_revision add foreign key (materia_id) references public.materias;
create table public.materia_versiones (
  id bigint generated always as identity primary key,
  materia_id integer not null references public.materias,
  numero integer not null,
  estado public.estado_registro not null default 'borrador',
  apto_tecnico boolean,
  nombre text not null, definicion text, inclusion text, exclusion text,
  alternativas text[] not null default '{}',
  superior_id integer references public.materias check (superior_id <> materia_id),
  relacionadas integer[] not null default '{}',
  fundamento text, cambio text not null default 'sustancial' check (cambio in ('sustancial','menor')),
  creada_el timestamptz not null default now(),
  unique (materia_id, numero)
);

-- 5. Voces: la tabla actual sigue siendo lo que lee la app -------------------
create sequence public.voces_id_nuevas start 2001;
alter table public.voces
  alter column id set default nextval('public.voces_id_nuevas'),
  add column materia_id integer references public.materias,
  add column version_vigente_id bigint,           -- null: todavía «sugerida»
  -- Retirada del catálogo. «activa» es lo que ve la app: también se apaga si se
  -- suspende la voz o si su materia ya muestra solo lo publicado.
  add column retirada boolean not null default false;
update public.voces set retirada = true where not activa;
create table public.voz_versiones (
  id bigint generated always as identity primary key,
  voz_id integer not null references public.voces,
  numero integer not null,
  estado public.estado_registro not null default 'borrador',
  apto_tecnico boolean,
  nombre text not null, definicion text, inclusion text, exclusion text,
  fuente_validacion text, fundamento text,
  cambio text not null default 'sustancial' check (cambio in ('sustancial','menor')),
  creada_el timestamptz not null default now(),
  unique (voz_id, numero)
);
alter table public.voces add foreign key (version_vigente_id) references public.voz_versiones;
create table public.voz_terminos (            -- UP: término no preferido
  version_id bigint not null references public.voz_versiones,
  termino text not null, ambiguo boolean not null default false,
  primary key (version_id, termino)
);
create table public.voz_materias (
  version_id bigint not null references public.voz_versiones,
  materia_id integer not null references public.materias,
  principal boolean not null default false,
  primary key (version_id, materia_id)
);
create unique index voz_una_materia_principal on public.voz_materias (version_id) where principal;
create table public.voz_relaciones (          -- TE se calcula al revés de TG; TR vale en los dos sentidos
  version_id bigint not null references public.voz_versiones,
  tipo text not null check (tipo in ('TG','TR')),
  voz_id integer not null references public.voces,
  primary key (version_id, tipo, voz_id)
);
create table public.sustituciones (
  id bigint generated always as identity primary key,
  tabla text not null, anterior_id bigint not null, nuevo_id bigint not null,
  tipo text not null check (tipo in ('fusion','division','reemplazo')),
  fundamento text not null, creado_el timestamptz not null default now(),
  check (anterior_id <> nuevo_id), unique (tabla, anterior_id, nuevo_id)
);

-- Una sola versión publicada y una sola en trabajo por registro.
create unique index voz_una_vigente on public.voz_versiones (voz_id) where estado in ('publicado','suspendido');
create unique index voz_una_en_trabajo on public.voz_versiones (voz_id) where estado in ('borrador','propuesto','en_revision','observado','validado');
create unique index materia_una_vigente on public.materia_versiones (materia_id) where estado in ('publicado','suspendido');
create unique index materia_una_en_trabajo on public.materia_versiones (materia_id) where estado in ('borrador','propuesto','en_revision','observado','validado');

-- 6. Fuentes: ficha única de cada fuente clasificada ------------------------
create table public.fuentes_juridicas (
  id bigint generated always as identity primary key,
  tipo text not null, fuente_id text not null,
  clase text,                              -- lista corta, reemplaza las categorías a mano
  misma_que_id bigint references public.fuentes_juridicas,   -- ficha repetida
  unique (tipo, fuente_id)
);
create function public.fuente_existe(p_tipo text, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_tipo
    when 'norma' then exists (select 1 from public.biblioteca_normas where id = p_id)
    when 'articulo' then exists (select 1 from public.biblioteca_articulos where id = p_id)
    when 'referencia' then exists (select 1 from public.biblioteca_referencias where id::text = p_id)
    when 'sumario' then exists (select 1 from public.biblioteca_sumarios where id::text = p_id)
    when 'ccyc' then exists (select 1 from public.ccyc_articulos where articulo::text = p_id)
    when 'fallo' then exists (select 1 from public.fallos where id = p_id)
    else false end $$;

-- 7. Asociaciones fuente–voz ------------------------------------------------
alter table public.fuente_voces
  add column ciclo public.estado_registro,
  add column apto_tecnico boolean,
  add column voz_version_id bigint references public.voz_versiones,
  add column dudosa boolean not null default false,
  add column propuesta text check (propuesta in ('validar','cambiar','descartar','agregar')),
  add column fundamento text,
  add column pasaje text,
  add column huella_texto text,
  add column viene_de_id bigint references public.fuente_voces;
update public.fuente_voces set ciclo = case estado when 'validada' then 'validado' when 'descartada' then 'obsoleto' else 'propuesto' end::public.estado_registro;
alter table public.fuente_voces alter column ciclo set not null, alter column ciclo set default 'propuesto';
insert into public.fuentes_juridicas (tipo, fuente_id) select distinct fuente_tipo, fuente_id from public.fuente_voces;
alter table public.fuente_voces
  add foreign key (fuente_tipo, fuente_id) references public.fuentes_juridicas (tipo, fuente_id),
  drop constraint fuente_voces_voz_id_fkey,
  add constraint fuente_voces_voz_id_fkey foreign key (voz_id) references public.voces;
alter table public.problema_voces
  drop constraint problema_voces_voz_id_fkey,
  add constraint problema_voces_voz_id_fkey foreign key (voz_id) references public.voces;

create function public.fuente_voces_al_guardar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare solo_publicado boolean;
begin
  if tg_op = 'DELETE' then
    if old.ciclo in ('validado','publicado','suspendido') then
      raise exception 'Una asociación validada no se borra.' using errcode = '23001';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if not public.fuente_existe(new.fuente_tipo, new.fuente_id) then
      raise exception 'La fuente % % no existe.', new.fuente_tipo, new.fuente_id using errcode = '23503';
    end if;
    insert into public.fuentes_juridicas (tipo, fuente_id) values (new.fuente_tipo, new.fuente_id) on conflict do nothing;
    if new.ciclo = 'propuesto' then
      new.ciclo := case new.estado when 'validada' then 'validado' when 'descartada' then 'obsoleto' else 'propuesto' end;
    end if;
  elsif new.ciclo = old.ciclo and (new.estado <> old.estado or new.voz_id <> old.voz_id) then
    -- La pantalla «Revisar voces» escribe el estado y a veces cambia la voz.
    if new.estado <> old.estado then
      new.ciclo := case new.estado when 'validada' then 'validado' when 'descartada' then 'obsoleto' else 'propuesto' end;
    end if;
    insert into public.historial_registros (tabla, registro_id, detalle, desde, hacia, por_ia, responsable, forma, fundamento)
    values ('fuente_voces', new.id, case when new.voz_id <> old.voz_id then jsonb_build_object('voz_id', old.voz_id) end,
      old.ciclo, new.ciclo, auth.uid() is null, auth.uid(), 'individual', 'Desde la pantalla de revisión.');
  end if;
  select m.modo = 'solo_publicado' into solo_publicado
  from public.voces v join public.materias m on m.id = v.materia_id where v.id = new.voz_id;
  new.estado := case
    when new.ciclo = 'publicado' then 'validada'
    when coalesce(solo_publicado, false) then 'descartada'
    when new.ciclo = 'validado' then 'validada'
    when new.ciclo in ('propuesto','en_revision') then 'sugerida'
    else 'descartada' end;
  return new;
end $$;
create trigger fuente_voces_guardar before insert or update or delete on public.fuente_voces
  for each row execute function public.fuente_voces_al_guardar();

-- 8. Cuestiones y criterios -------------------------------------------------
create table public.cuestiones (id bigint generated always as identity primary key, creada_el timestamptz not null default now());
create table public.cuestion_versiones (
  id bigint generated always as identity primary key,
  cuestion_id bigint not null references public.cuestiones, numero integer not null,
  estado public.estado_registro not null default 'borrador', apto_tecnico boolean,
  nombre text not null, descripcion text not null, formulaciones text[] not null default '{}', fundamento text,
  cambio text not null default 'sustancial' check (cambio in ('sustancial','menor')),
  creada_el timestamptz not null default now(), unique (cuestion_id, numero)
);
create table public.cuestion_voces (
  version_id bigint not null references public.cuestion_versiones, voz_id integer not null references public.voces,
  principal boolean not null default false, primary key (version_id, voz_id));
create table public.cuestion_materias (
  version_id bigint not null references public.cuestion_versiones, materia_id integer not null references public.materias,
  primary key (version_id, materia_id));
create table public.cuestion_relacionadas (
  version_id bigint not null references public.cuestion_versiones, cuestion_id bigint not null references public.cuestiones,
  primary key (version_id, cuestion_id));
create table public.cuestion_fuentes (
  id bigint generated always as identity primary key,
  cuestion_id bigint not null references public.cuestiones, fuente_id bigint not null references public.fuentes_juridicas,
  cuestion_version_id bigint references public.cuestion_versiones,
  relacion text not null check (relacion in ('regula','interpreta','aplica','analiza','menciona')),
  da_origen boolean not null default false,
  pasaje text not null check (btrim(pasaje) <> ''), ubicacion text, huella_texto text,
  estado public.estado_registro not null default 'propuesto', apto_tecnico boolean, fundamento text,
  unique (cuestion_id, fuente_id, relacion)
);
create table public.criterios (id bigint generated always as identity primary key,
  cuestion_id bigint not null references public.cuestiones, fuente_id bigint not null references public.fuentes_juridicas);
create table public.criterio_versiones (
  id bigint generated always as identity primary key,
  criterio_id bigint not null references public.criterios, numero integer not null,
  estado public.estado_registro not null default 'borrador', apto_tecnico boolean,
  enunciado text not null, pasaje text not null check (btrim(pasaje) <> ''), ubicacion text not null,
  organo text not null, fecha date, fundamento text,
  evolucion text not null default 'sin_datos' check (evolucion in ('sin_datos','mantenido','modificado','contradicho')),
  evolucion_fuente_id bigint references public.fuentes_juridicas,
  cambio text not null default 'sustancial' check (cambio in ('sustancial','menor')),
  creada_el timestamptz not null default now(), unique (criterio_id, numero),
  check (evolucion = 'sin_datos' or evolucion_fuente_id is not null)
);
create unique index cuestion_una_vigente on public.cuestion_versiones (cuestion_id) where estado in ('publicado','suspendido');
create unique index criterio_una_vigente on public.criterio_versiones (criterio_id) where estado in ('publicado','suspendido');
create unique index cuestion_una_en_trabajo on public.cuestion_versiones (cuestion_id) where estado in ('borrador','propuesto','en_revision','observado','validado');
create unique index criterio_una_en_trabajo on public.criterio_versiones (criterio_id) where estado in ('borrador','propuesto','en_revision','observado','validado');

-- El contenido de una versión validada o posterior no cambia: se hace otra.
create function public.version_fija() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Una versión no se borra.' using errcode = '23001'; end if;
  if old.estado in ('validado','publicado','suspendido','obsoleto')
     and (to_jsonb(new) - 'estado') is distinct from (to_jsonb(old) - 'estado') then
    raise exception 'Una versión % no se modifica: hay que crear otra.', old.estado using errcode = '23001';
  end if;
  if new.estado = old.estado and to_jsonb(new) is distinct from to_jsonb(old) then
    insert into public.historial_registros (tabla, registro_id, detalle, desde, hacia, por_ia, responsable, fundamento)
    values (tg_table_name, old.id, to_jsonb(old), old.estado, new.estado, auth.uid() is null, auth.uid(), 'Cambio de contenido.');
  end if;
  return new;
end $$;
create function public.detalle_fijo() returns trigger language plpgsql set search_path = '' as $$
declare e public.estado_registro; fila jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  execute format('select estado from public.%I where id = $1', tg_argv[0]) into e using (fila ->> 'version_id')::bigint;
  if e in ('validado','publicado','suspendido','obsoleto') then
    raise exception 'Una versión % no se modifica: hay que crear otra.', e using errcode = '23001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
do $$ declare t text; begin
  foreach t in array array['materia_versiones','voz_versiones','cuestion_versiones','criterio_versiones'] loop
    execute format('create trigger %I before update or delete on public.%I for each row execute function public.version_fija()', t||'_fija', t);
  end loop;
  foreach t in array array['voz_terminos','voz_materias','voz_relaciones'] loop
    execute format('create trigger %I before insert or update or delete on public.%I for each row execute function public.detalle_fijo(''voz_versiones'')', t||'_fijo', t);
  end loop;
  foreach t in array array['cuestion_voces','cuestion_materias','cuestion_relacionadas'] loop
    execute format('create trigger %I before insert or update or delete on public.%I for each row execute function public.detalle_fijo(''cuestion_versiones'')', t||'_fijo', t);
  end loop;
end $$;

-- Lo que ve la app de una voz, o de todas las de una materia.
create view public.voz_relaciones_completas with (security_invoker = true) as
  with r as (select v.voz_id as a, x.tipo, x.voz_id as b from public.voz_relaciones x join public.voz_versiones v on v.id = x.version_id and v.estado = 'publicado')
  select a as voz_id, tipo, b as otra_id from r
  union select b, case tipo when 'TG' then 'TE' else 'TR' end, a from r;

create function public.recalcular_visibles(p_voz integer, p_materia integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.voces v set activa = not v.retirada
    and not exists (select 1 from public.voz_versiones x where x.id = v.version_vigente_id and x.estado = 'suspendido')
    and (v.version_vigente_id is not null or not exists (select 1 from public.materias m where m.id = v.materia_id and m.modo = 'solo_publicado'))
  where v.id = p_voz or v.materia_id = p_materia;
  -- El disparador vuelve a calcular el estado que muestra la app.
  update public.fuente_voces f set estado = f.estado from public.voces v
  where v.id = f.voz_id and (v.id = p_voz or v.materia_id = p_materia);
end $$;

-- 9. Único camino para cambiar un estado ------------------------------------
create function public.impedimentos(p_tabla text, p_id bigint) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare r text[] := '{}'; x record;
begin
  if p_tabla = 'materia_versiones' then
    select * into x from public.materia_versiones where id = p_id;
    if x.definicion is null then r := r || 'Falta la definición.'::text; end if;
    if x.superior_id is not null and not exists (select 1 from public.materia_versiones where materia_id = x.superior_id and estado = 'publicado')
      then r := r || 'La materia superior no está publicada.'::text; end if;
    if exists (with recursive sube(id) as (
                 select x.superior_id union select v.superior_id from sube s join public.materia_versiones v on v.materia_id = s.id and v.estado = 'publicado')
               select 1 from sube where id = x.materia_id) then r := r || 'La jerarquía da la vuelta sobre sí misma.'::text; end if;
  elsif p_tabla = 'voz_versiones' then
    select * into x from public.voz_versiones where id = p_id;
    if x.definicion is null or x.inclusion is null or x.exclusion is null then r := r || 'Faltan la definición o los criterios de inclusión y exclusión.'::text; end if;
    if not exists (select 1 from public.voz_materias m join public.materia_versiones v on v.materia_id = m.materia_id and v.estado = 'publicado'
                   where m.version_id = p_id and m.principal) then r := r || 'La materia principal no está publicada.'::text; end if;
    if exists (select 1 from public.voz_relaciones g where g.version_id = p_id and g.tipo = 'TG'
               and not exists (select 1 from public.voz_versiones v where v.voz_id = g.voz_id and v.estado = 'publicado'))
      then r := r || 'El término genérico no está publicado.'::text; end if;
    if exists (select 1 from public.voz_versiones v where v.estado = 'publicado' and v.voz_id <> x.voz_id
               and lower(public.f_unaccent(v.nombre)) = lower(public.f_unaccent(x.nombre)))
      then r := r || 'Ya hay una voz publicada con ese nombre.'::text; end if;
    if exists (select 1 from public.voz_terminos t join public.voz_versiones v on v.estado = 'publicado' and v.voz_id <> x.voz_id
               and lower(public.f_unaccent(v.nombre)) = lower(public.f_unaccent(t.termino)) where t.version_id = p_id)
      then r := r || 'Un sinónimo es el nombre de otra voz publicada.'::text; end if;
    if exists (with recursive sube(voz) as (
                 select voz_id from public.voz_relaciones where version_id = p_id and tipo = 'TG'
                 union select g.voz_id from sube s join public.voz_versiones v on v.voz_id = s.voz and v.estado = 'publicado'
                   join public.voz_relaciones g on g.version_id = v.id and g.tipo = 'TG')
               select 1 from sube where voz = x.voz_id) then r := r || 'La jerarquía da la vuelta sobre sí misma.'::text; end if;
  elsif p_tabla = 'fuente_voces' then
    select * into x from public.fuente_voces where id = p_id;
    if not exists (select 1 from public.voz_versiones where voz_id = x.voz_id and estado = 'publicado') then r := r || 'La voz no está publicada.'::text; end if;
    if not public.fuente_existe(x.fuente_tipo, x.fuente_id) then r := r || 'La fuente ya no existe.'::text; end if;
  elsif p_tabla = 'cuestion_versiones' then
    select * into x from public.cuestion_versiones where id = p_id;
    if not exists (select 1 from public.cuestion_voces where version_id = p_id and principal)
       or exists (select 1 from public.cuestion_voces c where c.version_id = p_id and c.principal
                  and not exists (select 1 from public.voz_versiones v where v.voz_id = c.voz_id and v.estado = 'publicado'))
      then r := r || 'Las voces principales no están publicadas.'::text; end if;
    if not exists (select 1 from public.cuestion_fuentes where cuestion_id = x.cuestion_id and da_origen and estado in ('validado','publicado'))
      then r := r || 'No tiene una fuente de origen validada.'::text; end if;
  elsif p_tabla = 'cuestion_fuentes' then
    select * into x from public.cuestion_fuentes where id = p_id;
    if x.relacion = 'menciona' then r := r || 'Una mención incidental no se publica.'::text; end if;
    if not exists (select 1 from public.cuestion_versiones where cuestion_id = x.cuestion_id and estado = 'publicado') then r := r || 'La cuestión no está publicada.'::text; end if;
  elsif p_tabla = 'criterio_versiones' then
    if not exists (select 1 from public.criterio_versiones k join public.criterios c on c.id = k.criterio_id
                   join public.cuestion_versiones q on q.cuestion_id = c.cuestion_id and q.estado = 'publicado' where k.id = p_id)
      then r := r || 'La cuestión no está publicada.'::text; end if;
  end if;
  return r;
end $$;

create function public.cambiar_estado(p_tabla text, p_id bigint, p_hacia public.estado_registro, p_fundamento text,
  p_forma text default null, p_lote text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  col text := case when p_tabla = 'fuente_voces' then 'ciclo' else 'estado' end;
  de public.estado_registro; t record; faltan text[]; apto boolean; duenio text; v public.voz_versiones;
begin
  if p_tabla not in ('materia_versiones','voz_versiones','cuestion_versiones','criterio_versiones','fuente_voces','cuestion_fuentes') then
    raise exception 'Tabla desconocida.' using errcode = '22023'; end if;
  execute format('select %I, apto_tecnico from public.%I where id = $1 for update', col, p_tabla) into de, apto using p_id;
  if de is null then raise exception 'El registro no existe.' using errcode = 'P0002'; end if;
  select * into t from public.transiciones_estado where desde = de and hacia = p_hacia;
  if not found then raise exception 'No se puede pasar de % a %.', de, p_hacia using errcode = '23514'; end if;
  if auth.uid() is not null and not public.es_editor_biblioteca() then raise exception 'Hace falta el rol de responsable.' using errcode = '42501'; end if;
  if t.solo_responsable and (auth.uid() is null or not public.es_editor_biblioteca()) then
    raise exception 'Esa decisión es del responsable.' using errcode = '42501'; end if;
  if p_hacia = 'validado' and apto is not true then raise exception 'Falta la revisión técnica.' using errcode = '23514'; end if;
  if p_hacia = 'validado' and p_forma is null then raise exception 'Falta la forma de validación.' using errcode = '23514'; end if;
  if p_hacia = 'publicado' then
    faltan := public.impedimentos(p_tabla, p_id);
    if cardinality(faltan) > 0 then raise exception 'No se puede publicar: %', array_to_string(faltan, ' ') using errcode = '23514'; end if;
    -- La versión anterior deja su lugar a la nueva.
    if p_tabla = 'voz_versiones' then select * into v from public.voz_versiones where id = p_id; end if;
    duenio := case p_tabla when 'voz_versiones' then 'voz_id' when 'materia_versiones' then 'materia_id'
      when 'cuestion_versiones' then 'cuestion_id' when 'criterio_versiones' then 'criterio_id' end;
    if duenio is not null then
      for t in execute format('select a.id, a.estado from public.%1$I a join public.%1$I n on n.id = $1 and n.%2$I = a.%2$I
        where a.id <> n.id and a.estado in (''publicado'',''suspendido'')', p_tabla, duenio) using p_id loop
        execute format('update public.%I set estado = ''obsoleto'' where id = $1', p_tabla) using t.id;
        insert into public.historial_registros (tabla, registro_id, desde, hacia, por_ia, responsable, fundamento)
        values (p_tabla, t.id, t.estado, 'obsoleto', false, auth.uid(), 'Reemplazada por una versión nueva.');
      end loop;
    end if;
  end if;
  execute format('update public.%I set %I = $1 where id = $2', p_tabla, col) using p_hacia, p_id;
  insert into public.historial_registros (tabla, registro_id, desde, hacia, por_ia, responsable, forma, lote_id, fundamento)
  values (p_tabla, p_id, de, p_hacia, auth.uid() is null, auth.uid(), p_forma, p_lote, p_fundamento);
  -- La app lee la copia publicada.
  if p_tabla = 'voz_versiones' and p_hacia = 'publicado' then
    update public.voces z set nombre = v.nombre, nota_alcance = v.definicion, version_vigente_id = v.id, retirada = false,
      sinonimos = coalesce((select array_agg(termino order by termino) from public.voz_terminos where version_id = v.id), '{}'),
      relacionadas = coalesce((select array_agg(o.nombre order by o.nombre) from public.voz_relaciones_completas r
        join public.voces o on o.id = r.otra_id and o.activa where r.voz_id = z.id and r.tipo = 'TR'), '{}'),
      materia_id = m.materia_id,
      materia = (select nombre from public.materia_versiones where materia_id = m.materia_id and estado = 'publicado')
    from public.voz_materias m where m.version_id = v.id and m.principal and z.id = v.voz_id;
    perform public.recalcular_visibles(v.voz_id, null);
  elsif p_tabla = 'voz_versiones' and de in ('publicado','suspendido') then
    update public.voces set retirada = retirada or p_hacia = 'obsoleto' where version_vigente_id = p_id returning id into v.voz_id;
    perform public.recalcular_visibles(v.voz_id, null);
  elsif p_tabla = 'materia_versiones' and p_hacia = 'publicado' then
    update public.voces z set materia = m.nombre from public.materia_versiones m where m.id = p_id and z.materia_id = m.materia_id;
  elsif p_tabla = 'fuente_voces' and p_hacia = 'publicado' then
    update public.fuente_voces f set voz_version_id = (select version_vigente_id from public.voces where id = f.voz_id) where f.id = p_id;
  end if;
end $$;

-- 10. Fusionar ---------------------------------------------------------------
create function public.fusionar_voz(p_anterior integer, p_nueva integer, p_equivalentes boolean, p_fundamento text)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; r record;
begin
  if auth.uid() is null or not public.es_editor_biblioteca() then raise exception 'Esa decisión es del responsable.' using errcode = '42501'; end if;
  if not exists (select 1 from public.voces where id = p_nueva and activa) then raise exception 'La voz de destino no está en uso.' using errcode = '23514'; end if;
  insert into public.sustituciones (tabla, anterior_id, nuevo_id, tipo, fundamento) values ('voces', p_anterior, p_nueva, 'fusion', p_fundamento);
  -- Solo si son equivalentes se conserva lo ya validado; si no, vuelve a propuesta.
  insert into public.fuente_voces (fuente_tipo, fuente_id, voz_id, origen, puntaje, validado_por, validado_el, ciclo, fundamento, pasaje, huella_texto, viene_de_id)
  select fuente_tipo, fuente_id, p_nueva, origen, puntaje,
    case when p_equivalentes then validado_por end, case when p_equivalentes then validado_el end,
    case when p_equivalentes and ciclo in ('validado','publicado') then 'validado' else 'propuesto' end::public.estado_registro,
    p_fundamento, pasaje, huella_texto, id
  from public.fuente_voces where voz_id = p_anterior and ciclo not in ('obsoleto','observado','borrador')
  on conflict (fuente_tipo, fuente_id, voz_id) do nothing;
  get diagnostics n = row_count;
  for r in select id, ciclo from public.fuente_voces where voz_id = p_anterior and ciclo <> 'obsoleto' loop
    update public.fuente_voces set ciclo = 'obsoleto' where id = r.id;
    insert into public.historial_registros (tabla, registro_id, desde, hacia, por_ia, responsable, forma, fundamento)
    values ('fuente_voces', r.id, r.ciclo, 'obsoleto', false, auth.uid(), 'por_lote', p_fundamento);
  end loop;
  for r in select id, estado from public.voz_versiones where voz_id = p_anterior and estado <> 'obsoleto' loop
    update public.voz_versiones set estado = 'obsoleto' where id = r.id;
    insert into public.historial_registros (tabla, registro_id, desde, hacia, por_ia, responsable, forma, fundamento)
    values ('voz_versiones', r.id, r.estado, 'obsoleto', false, auth.uid(), 'individual', p_fundamento);
  end loop;
  -- Los casos de los abogados pasan a la voz nueva y conservan la anterior.
  insert into public.problema_voces (problema_id, voz_id, user_id, origen)
  select problema_id, p_nueva, user_id, origen from public.problema_voces where voz_id = p_anterior on conflict do nothing;
  update public.guias_materia set voces_fijas = array_replace(voces_fijas, p_anterior, p_nueva), voces_tildadas = array_replace(voces_tildadas, p_anterior, p_nueva)
  where p_anterior = any (voces_fijas || voces_tildadas);
  update public.voces set retirada = true where id = p_anterior;
  perform public.recalcular_visibles(p_anterior, null);
  return n;
end $$;

-- 11. Lo que ve la app ------------------------------------------------------
create function public.cambiar_modo_de_materia(p_materia integer, p_modo text, p_fundamento text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_version bigint;
begin
  if auth.uid() is null or not public.es_editor_biblioteca() then raise exception 'Esa decisión es del responsable.' using errcode = '42501'; end if;
  select id into v_version from public.materia_versiones where materia_id = p_materia and estado = 'publicado';
  if v_version is null then raise exception 'La materia todavía no está publicada.' using errcode = '23514'; end if;
  update public.materias set modo = p_modo where id = p_materia;
  insert into public.historial_registros (tabla, registro_id, detalle, desde, hacia, por_ia, responsable, fundamento)
  values ('materia_versiones', v_version, jsonb_build_object('modo', p_modo), 'publicado', 'publicado', false, auth.uid(), p_fundamento);
  perform public.recalcular_visibles(null, p_materia);
end $$;

-- Qué se toca si cambia una voz: se mira antes de fusionar, dividir o retirar.
create function public.impacto_de_voz(p_voz integer) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'asociaciones', (select count(*) from public.fuente_voces where voz_id = p_voz and ciclo <> 'obsoleto'),
    'validadas', (select count(*) from public.fuente_voces where voz_id = p_voz and ciclo in ('validado','publicado')),
    'casos', (select count(*) from public.problema_voces where voz_id = p_voz),
    'cuestiones', (select count(distinct v.cuestion_id) from public.cuestion_voces c join public.cuestion_versiones v on v.id = c.version_id and v.estado <> 'obsoleto' where c.voz_id = p_voz),
    'relaciones', (select count(*) from public.voz_relaciones r join public.voz_versiones v on v.id = r.version_id and v.estado <> 'obsoleto' where r.voz_id = p_voz or v.voz_id = p_voz),
    'guias', (select count(*) from public.guias_materia where p_voz = any (voces_fijas)))
$$;

-- Dividir: recién cuando cada asociación vigente ya tiene su voz nueva.
create function public.dividir_voz(p_anterior integer, p_nuevas integer[], p_fundamento text) returns void
language plpgsql security definer set search_path = '' as $$
declare n integer; r record;
begin
  if auth.uid() is null or not public.es_editor_biblioteca() then raise exception 'Esa decisión es del responsable.' using errcode = '42501'; end if;
  select count(*) into n from public.fuente_voces f where f.voz_id = p_anterior and f.ciclo not in ('obsoleto','observado')
    and not exists (select 1 from public.fuente_voces g where g.voz_id = any (p_nuevas) and g.fuente_tipo = f.fuente_tipo and g.fuente_id = f.fuente_id and g.ciclo <> 'obsoleto');
  if n > 0 then raise exception 'Faltan repartir % asociaciones.', n using errcode = '23514'; end if;
  insert into public.sustituciones (tabla, anterior_id, nuevo_id, tipo, fundamento) select 'voces', p_anterior, x, 'division', p_fundamento from unnest(p_nuevas) x;
  for r in select id, ciclo from public.fuente_voces where voz_id = p_anterior and ciclo <> 'obsoleto' loop
    update public.fuente_voces set ciclo = 'obsoleto' where id = r.id;
    insert into public.historial_registros (tabla, registro_id, desde, hacia, por_ia, responsable, forma, fundamento)
    values ('fuente_voces', r.id, r.ciclo, 'obsoleto', false, auth.uid(), 'por_lote', p_fundamento);
  end loop;
  for r in select id, estado from public.voz_versiones where voz_id = p_anterior and estado <> 'obsoleto' loop
    update public.voz_versiones set estado = 'obsoleto' where id = r.id;
    insert into public.historial_registros (tabla, registro_id, desde, hacia, por_ia, responsable, forma, fundamento)
    values ('voz_versiones', r.id, r.estado, 'obsoleto', false, auth.uid(), 'individual', p_fundamento);
  end loop;
  update public.voces set retirada = true where id = p_anterior;
  perform public.recalcular_visibles(p_anterior, null);
end $$;

-- Lotes: la muestra la sortea la base, y las dudosas se miran siempre.
create function public.sortear_muestra(p_lote text) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if auth.uid() is not null and not public.es_editor_biblioteca() then raise exception 'Hace falta el rol de responsable.' using errcode = '42501'; end if;
  if exists (select 1 from public.lote_registros where lote_id = p_lote and en_muestra) then raise exception 'La muestra de este lote ya se sorteó.' using errcode = '23514'; end if;
  with total as (select ceil(count(*) * l.muestra_cada_100 / 100.0)::integer as cuantas from public.lotes_revision l
                 join public.lote_registros r on r.lote_id = l.id and not r.dudoso where l.id = p_lote group by l.muestra_cada_100),
  elegidos as (select registro_id, tabla from public.lote_registros where lote_id = p_lote and not dudoso order by random() limit (select cuantas from total))
  update public.lote_registros r set en_muestra = true from elegidos e where r.lote_id = p_lote and r.registro_id = e.registro_id and r.tabla = e.tabla;
  get diagnostics n = row_count; return n;
end $$;
create function public.cerrar_lote(p_lote text, p_fundamento text) returns text language plpgsql security definer set search_path = '' as $$
declare l public.lotes_revision; malas integer; r record;
begin
  if auth.uid() is null or not public.es_editor_biblioteca() then raise exception 'Esa decisión es del responsable.' using errcode = '42501'; end if;
  select * into l from public.lotes_revision where id = p_lote and estado = 'abierto' for update;
  if not found then raise exception 'El lote no está abierto.' using errcode = '23514'; end if;
  if not exists (select 1 from public.lote_registros where lote_id = p_lote and en_muestra)
     and exists (select 1 from public.lote_registros where lote_id = p_lote and not dudoso) then raise exception 'Falta sortear la muestra.' using errcode = '23514'; end if;
  if exists (select 1 from public.lote_registros where lote_id = p_lote and (dudoso or en_muestra) and correcto is null) then
    raise exception 'Faltan respuestas en las dudosas o en la muestra.' using errcode = '23514'; end if;
  select count(*) into malas from public.lote_registros where lote_id = p_lote and en_muestra and not correcto;
  if malas >= l.errores_para_rehacer then
    update public.lotes_revision set estado = 'rehacer' where id = p_lote; return 'rehacer';
  end if;
  for r in select * from public.lote_registros where lote_id = p_lote loop
    perform public.cambiar_estado(r.tabla, r.registro_id, case when r.correcto is false then 'observado' else 'validado' end::public.estado_registro,
      p_fundamento, case when r.dudoso or r.en_muestra then 'individual' else 'por_muestra' end, p_lote);
  end loop;
  update public.lotes_revision set estado = 'aprobado' where id = p_lote; return 'aprobado';
end $$;

-- 12. Carga inicial, sin cambiar lo que se ve -------------------------------
insert into public.materias (voz_anterior_id) select id from public.voces where activa and padre_id is null order by id;
update public.materias m set patron = x.patron from public.voces v, (values
    ('Administrativo', 'administrativ|licitaci|contratacion publica|empleo publico'),
    ('Contencioso administrativo', 'administrativ|licitaci|contratacion publica|empleo publico'),
    ('Constitucional y amparo', 'administrativ|constitucional|amparo'),
    ('Consumo', 'consum|administrativ'),
    ('Derecho del trabajo', 'laboral|trabajo'),
    ('Seguridad social', 'previsional|seguridad social|jubila'),
    ('Contratos', 'civil|contrat|locaci|obligaci'),
    ('Obligaciones', 'civil|comercial|obligaci'),
    ('Responsabilidad civil y daños', 'civil|dano|responsab'),
    ('Parte general civil', 'civil|persona'),
    ('Derechos reales', 'reales|propiedad horizontal|inmobiliari'),
    ('Comercial, sociedades y concursos', 'comercial|societari|sociedad|concurs|quiebra'),
    ('Familia', 'familia|divorcio|aliment'),
    ('Sucesiones', 'sucesi|sucesori'),
    ('Tributario', 'tributari|impuesto|fiscal'),
    ('Penal y procesal penal', 'penal'),
    ('Procesal civil', 'procesal')
  ) as x (nombre, patron) where v.id = m.voz_anterior_id and v.nombre = x.nombre;
insert into public.materia_versiones (materia_id, numero, estado, nombre, definicion, fundamento)
  select m.id, 1, 'propuesto', v.nombre, v.nota_alcance, 'Carga inicial.' from public.materias m join public.voces v on v.id = m.voz_anterior_id;
update public.voces v set materia_id = m.id from public.materias m where v.activa and coalesce(v.padre_id, v.id) = m.voz_anterior_id;
insert into public.voz_versiones (voz_id, numero, estado, nombre, definicion, fundamento)
  select id, 1, 'propuesto', nombre, nota_alcance, 'Carga inicial: la voz tal como estaba.' from public.voces where activa and padre_id is not null order by id;
insert into public.voz_terminos (version_id, termino) select distinct w.id, s from public.voz_versiones w join public.voces v on v.id = w.voz_id, unnest(v.sinonimos) s;
insert into public.voz_materias (version_id, materia_id, principal) select w.id, v.materia_id, true from public.voz_versiones w join public.voces v on v.id = w.voz_id;
insert into public.voz_relaciones (version_id, tipo, voz_id)
  select distinct w.id, 'TR', o.id from public.voz_versiones w join public.voces v on v.id = w.voz_id, unnest(v.relacionadas) n
  join public.voces o on o.activa and o.nombre = n;

-- Una carga que trae la materia por su nombre queda igual vinculada a ella.
create function public.voz_con_materia() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.materia_id is null then
    select m.id into new.materia_id from public.materias m join public.voces v on v.id = m.voz_anterior_id where v.nombre = new.materia;
  end if;
  return new;
end $$;
create trigger voces_con_materia before insert on public.voces for each row execute function public.voz_con_materia();

-- 13. «Buscar por voces» reconoce la materia por su registro y no por el nombre,
-- para poder renombrar una materia sin dejar de encontrar sus voces.
create or replace function public.voces_del_problema(p_problema_id uuid)
returns table (voz_id integer, nombre text, grupo text, por text, tildada boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  texto text;
  mat text;
  ramas integer[];
begin
  if not public.es_mi_problema(p_problema_id) then
    raise exception 'El problema no existe o no es tuyo.' using errcode = '42501';
  end if;
  select lower(public.f_unaccent(concat_ws(' ', p.titulo, p.hechos, p.pretension))),
         lower(public.f_unaccent(coalesce(p.materia, '')))
    into texto, mat
    from public.problemas p where p.id = p_problema_id;

  select coalesce(array_agg(m.id), '{}') into ramas from public.materias m where mat ~ m.patron;

  return query
  with terminos as (
    select v.id, v.nombre as voz, x as termino, lower(public.f_unaccent(x)) as plano
    from public.voces v, unnest(array[v.nombre] || v.sinonimos) x
    where v.activa and v.padre_id is not null
      -- Sin una materia reconocida se compara con todo el tesauro.
      and (cardinality(ramas) = 0 or v.materia_id = any (ramas))
  ),
  halladas as (
    select distinct on (t.id) t.id, t.voz, t.termino
    from terminos t
    where t.plano not in ('causa', 'objeto', 'finalidad', 'competencia', 'jerarquia', 'plazo', 'cargo', 'poder',
                          'pago', 'cumplimiento', 'prueba', 'oferta', 'publicidad', 'contrato', 'dano', 'menor')
      -- Cada palabra puede estar en plural.
      and texto ~ ('\m' || regexp_replace(regexp_replace(t.plano, '[^a-z0-9ñ ]', '.', 'g'), ' +', '(s|es)?\\s+', 'g') || '(s|es)?\M')
    order by t.id, (t.termino = t.voz) desc, length(t.termino) desc
  ),
  fijas as (
    select f.id, min(f.puesto) as puesto, bool_or(f.id = any (g.voces_tildadas)) as tildada
    from public.guia_del_problema(p_problema_id) g, unnest(g.voces_fijas) with ordinality as f (id, puesto)
    group by f.id
  )
  select q.id, q.nombre, q.grupo, q.por, q.tildada
  from (
    select h.id, h.voz as nombre, 'relato'::text as grupo, h.termino as por, true as tildada, 0 as g, 0::bigint as puesto from halladas h
    union all
    select v.id, v.nombre, 'fija', null, f.tildada, 1, f.puesto
    from fijas f join public.voces v on v.id = f.id and v.activa
    where not exists (select 1 from halladas h where h.id = f.id)
  ) q
  order by q.g, q.puesto, q.nombre;
end;
$$;

-- 14. Permisos --------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['transiciones_estado','lotes_revision','lote_registros','historial_registros','materias','materia_versiones','voz_versiones',
    'voz_terminos','voz_materias','voz_relaciones','sustituciones','fuentes_juridicas','cuestiones','cuestion_versiones','cuestion_voces',
    'cuestion_materias','cuestion_relacionadas','cuestion_fuentes','criterios','criterio_versiones'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated, service_role', t);
    execute format('create policy %I on public.%I for select to authenticated using (%s)', t||'_lectura', t,
      case when t in ('materia_versiones','voz_versiones','cuestion_versiones','criterio_versiones','cuestion_fuentes')
           then '(estado = ''publicado'' or (select public.es_editor_biblioteca()))'
           when t in ('materias','fuentes_juridicas','sustituciones') then 'true'
           when t in ('voz_terminos','voz_materias','voz_relaciones') then 'exists (select 1 from public.voz_versiones v where v.id = version_id)'
           when t in ('cuestion_voces','cuestion_materias','cuestion_relacionadas') then 'exists (select 1 from public.cuestion_versiones v where v.id = version_id)'
           when t = 'cuestiones' then 'exists (select 1 from public.cuestion_versiones v where v.cuestion_id = cuestiones.id)'
           when t = 'criterios' then 'exists (select 1 from public.criterio_versiones v where v.criterio_id = criterios.id)'
           else '(select public.es_editor_biblioteca())' end);
  end loop;
end $$;
revoke all on public.voz_relaciones_completas from anon, authenticated;
grant select on public.voz_relaciones_completas to authenticated, service_role;
revoke execute on function public.cambiar_estado(text,bigint,public.estado_registro,text,text,text), public.fusionar_voz(integer,integer,boolean,text),
  public.impedimentos(text,bigint), public.fuente_existe(text,text) from public, anon;
revoke execute on function public.recalcular_visibles(integer,integer) from public, anon, authenticated;
revoke execute on function public.cambiar_modo_de_materia(integer,text,text) from public, anon;
grant execute on function public.cambiar_modo_de_materia(integer,text,text) to authenticated, service_role;
revoke execute on function public.impacto_de_voz(integer), public.dividir_voz(integer,integer[],text), public.sortear_muestra(text), public.cerrar_lote(text,text) from public, anon;
grant execute on function public.impacto_de_voz(integer), public.dividir_voz(integer,integer[],text), public.sortear_muestra(text), public.cerrar_lote(text,text) to authenticated, service_role;
grant execute on function public.cambiar_estado(text,bigint,public.estado_registro,text,text,text), public.fusionar_voz(integer,integer,boolean,text) to authenticated, service_role;
grant execute on function public.impedimentos(text,bigint) to authenticated, service_role;
revoke execute on function public.fuente_voces_al_guardar(), public.version_fija(), public.voz_con_materia() from public, anon, authenticated;
revoke execute on function public.impacto_de_voz(integer) from authenticated;
