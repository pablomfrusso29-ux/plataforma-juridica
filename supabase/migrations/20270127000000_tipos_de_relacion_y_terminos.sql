-- Tipos de relación entre voces y clases de término. Pedido de Pablo al aprobar
-- el lote E4-01: un componente no es una especie, y una variante de búsqueda no
-- es un sinónimo.

-- 1. Relaciones: la jerarquía dice de qué tipo es. TR es asociación conceptual.
alter table public.voz_relaciones
  add column clase text check (clase in ('genero_especie','todo_parte')),
  add constraint voz_relaciones_clase check ((tipo = 'TG') = (clase is not null));
create or replace view public.voz_relaciones_completas with (security_invoker = true) as
  with r as (select v.voz_id as a, x.tipo, x.voz_id as b, x.clase from public.voz_relaciones x join public.voz_versiones v on v.id = x.version_id and v.estado = 'publicado')
  select a as voz_id, tipo, b as otra_id, clase from r
  union select b, case tipo when 'TG' then 'TE' else 'TR' end, a, clase from r;

-- 2. Términos: solo «sinonimo» genera equivalencia. Nulo: todavía sin clasificar.
alter table public.voz_terminos
  add column clase text check (clase in ('sinonimo','variante')),
  add constraint voz_terminos_ambiguo check (not ambiguo or clase is distinct from 'sinonimo');
alter table public.voces add column variantes text[] not null default '{}';
comment on column public.voces.variantes is 'Términos que ofrecen la voz como resultado posible. No son sinónimos.';

-- 3. Una voz nueva no se ve en la app hasta que se publica. Las de la carga
-- inicial (hasta 2000) siguen con la regla de su materia.
create or replace function public.voz_con_materia() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.materia_id is null then
    select m.id into new.materia_id from public.materias m join public.voces v on v.id = m.voz_anterior_id where v.nombre = new.materia;
  end if;
  if new.id > 2000 and new.version_vigente_id is null then new.activa := false; end if;
  return new;
end $$;
create or replace function public.recalcular_visibles(p_voz integer, p_materia integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.voces v set activa = not v.retirada
    and not exists (select 1 from public.voz_versiones x where x.id = v.version_vigente_id and x.estado = 'suspendido')
    and (v.version_vigente_id is not null or (v.id <= 2000
      and not exists (select 1 from public.materias m where m.id = v.materia_id and m.modo = 'solo_publicado')))
  where v.id = p_voz or v.materia_id = p_materia;
  -- El disparador vuelve a calcular el estado que muestra la app.
  update public.fuente_voces f set estado = f.estado from public.voces v
  where v.id = f.voz_id and (v.id = p_voz or v.materia_id = p_materia);
end $$;

-- 4. Al publicar: exige términos clasificados, admite un término ambiguo que
-- también es el nombre de otra voz, y copia cada clase a su columna.
create or replace function public.impedimentos(p_tabla text, p_id bigint) returns text[]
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
               and lower(public.f_unaccent(v.nombre)) = lower(public.f_unaccent(t.termino)) where t.version_id = p_id and not t.ambiguo)
      then r := r || 'Un sinónimo es el nombre de otra voz publicada.'::text; end if;
    if exists (select 1 from public.voz_terminos where version_id = p_id and clase is null)
      then r := r || 'Hay términos sin clasificar: sinónimo o variante de búsqueda.'::text; end if;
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

create or replace function public.cambiar_estado(p_tabla text, p_id bigint, p_hacia public.estado_registro, p_fundamento text,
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
      sinonimos = coalesce((select array_agg(termino order by termino) from public.voz_terminos where version_id = v.id and clase = 'sinonimo'), '{}'),
      variantes = coalesce((select array_agg(termino order by termino) from public.voz_terminos where version_id = v.id and clase = 'variante'), '{}'),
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
