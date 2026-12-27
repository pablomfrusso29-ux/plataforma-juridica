-- Códigos nacionales en la Biblioteca. Los códigos procesales de la Nación (civil y
-- comercial, penal y penal federal) rigen en la justicia nacional y federal, no
-- en los tribunales de una provincia: llevan el ámbito «Justicia nacional y
-- federal» y solo se proponen en casos de esa jurisdicción («nacion»). Los de
-- fondo (Penal, Aduanero, de Minería…) llevan «Nacional» y valen para todos.
-- No borra ni cambia datos.
--
-- Los datos se arman con scripts/codigos-nacionales-desde-argentina.py. ESTA
-- MIGRACIÓN VA ANTES QUE LOS DATOS. Las dos funciones son las de
-- 20270210000000 y 20270210010000 con esa jurisdicción más.

create or replace function public.buscar_biblioteca(q text default null, clases text[] default null, voces integer[] default null, limite integer default 20, jurisdiccion text default 'tdf')
returns table (tipo text, fuente_id text, subtipo text, clase text, titulo text, organo text, fecha date, resumen text, url text, enlace_publico boolean, jerarquia integer, rank real, norma_id text)
language plpgsql
stable
set search_path to ''
as $$
declare
  texto text := nullif(trim(q), '');
  plano text := lower(public.f_unaccent(coalesce(nullif(trim(q), ''), '')));
  consulta tsquery;
  ids_voces integer[];
  t text;
  -- Ámbitos que no son los de la búsqueda.
  ajenos text[] := case when buscar_biblioteca.jurisdiccion = 'todas' then '{}' else array(
    select a.ambito
      from (values ('tdf', 'Tierra del Fuego'), ('mendoza', 'Mendoza'), ('cordoba', 'Córdoba'),
                   ('pba', 'Provincia de Buenos Aires'), ('caba', 'Ciudad de Buenos Aires'),
                   ('nacion', 'Justicia nacional y federal')) a (codigo, ambito)
     where a.codigo is distinct from buscar_biblioteca.jurisdiccion
  ) end;
begin
  select coalesce(array_agg(v.id), '{}')
    into ids_voces
    from public.voces v
   where v.activa
     and (
       v.id = any (coalesce(voces, '{}'))
       or (texto is not null and (
         lower(public.f_unaccent(v.nombre)) = plano
         or exists (select 1 from unnest(v.sinonimos) s where lower(public.f_unaccent(s)) = plano)
       ))
     );

  if texto is not null then
    consulta := websearch_to_tsquery('spanish', public.f_unaccent(texto));
  end if;
  for t in
    select x from public.voces v, unnest(array[v.nombre] || v.sinonimos) x
     where v.id = any (ids_voces)
  loop
    consulta := case
      when consulta is null or numnode(consulta) = 0 then phraseto_tsquery('spanish', public.f_unaccent(t))
      else consulta || phraseto_tsquery('spanish', public.f_unaccent(t))
    end;
  end loop;
  if consulta is not null and numnode(consulta) = 0 then
    consulta := null;
  end if;

  return query
  -- Las voces y los sumarios que coinciden se buscan una sola vez, y el puntaje
  -- del texto se calcula solo para lo que coincide: con miles de artículos,
  -- hacerlo fila por fila era lo que más tardaba.
  with con_voz as materialized (
    select fv.fuente_tipo, fv.fuente_id, max(case fv.estado when 'validada' then 1.0 else 0.4 end) as por_voz
      from public.fuente_voces fv
     where fv.voz_id = any (ids_voces)
       and fv.estado in ('validada', 'sugerida')
     group by 1, 2
  ),
  con_sumario as materialized (
    select distinct s.referencia_id::text as fuente_id
      from public.biblioteca_sumarios s
     where consulta is not null
       and s.estado = 'validado'
       and to_tsvector('spanish', public.f_unaccent(s.supuesto || ' ' || s.regla || ' ' || coalesce(s.fundamento, ''))) @@ consulta
  ),
  candidatas as (
    select
      f.*,
      v.por_voz,
      case when texto is not null
        then extensions.word_similarity(plano, lower(public.f_unaccent(f.titulo))) else 0 end as por_titulo,
      (s.fuente_id is not null) as en_sumario
    from public.biblioteca_fuentes f
    left join con_voz v on v.fuente_tipo = f.tipo and v.fuente_id = f.fuente_id
    left join con_sumario s on f.tipo = 'referencia' and s.fuente_id = f.fuente_id
    where (clases is null or f.clase = any (clases))
      and (f.tipo not in ('norma', 'articulo', 'reglamentacion') or f.organo is null or f.organo <> all (ajenos))
  ),
  puntuadas as (
    select
      c.*,
      (case when consulta is not null then ts_rank(c.busqueda, consulta) else 0 end
        + coalesce(c.por_voz, 0) + case when c.por_titulo >= 0.5 then c.por_titulo * 0.5 else 0 end
        + case when c.en_sumario then 0.3 else 0 end)::real as puntaje
    from candidatas c
    where (texto is null and cardinality(ids_voces) = 0)
       or (consulta is not null and c.busqueda @@ consulta)
       or c.por_voz is not null
       or c.por_titulo >= 0.5
       or c.en_sumario
  ),
  numeradas as (
    select p.*, row_number() over (
      partition by p.clase
      order by p.puntaje desc, p.jerarquia nulls last, p.fecha desc nulls last, p.titulo
    ) as n
    from puntuadas p
  )
  select x.tipo, x.fuente_id, x.subtipo, x.clase, x.titulo, x.organo, x.fecha, x.resumen, x.url,
         x.enlace_publico, x.jerarquia, x.puntaje, x.norma_id
    from numeradas x
   where x.n <= greatest(1, least(coalesce(limite, 20), 200))
   order by array_position(array['Normativa', 'Precedentes', 'Fallos', 'Doctrina'], x.clase), x.n;
end;
$$;

create or replace function public.ambitos_ajenos(p_problema_id uuid)
returns text[]
language sql
stable security definer
set search_path = ''
as $$
  with del_caso as (
    select e.jurisdiccion
      from public.problemas p
      left join public.consultas c on c.id = p.consulta_id
      join public.expedientes e on e.caso_id = coalesce(p.caso_id, c.caso_id)
     where p.id = p_problema_id
  ),
  propias as (
    select jurisdiccion from del_caso
    union all
    select coalesce(
      (select f.jurisdiccion from public.problemas p join public.perfiles f on f.id = p.user_id where p.id = p_problema_id), 'tdf')
     where not exists (select 1 from del_caso)
  )
  select array(
    select a.ambito
      from (values ('tdf', 'Tierra del Fuego'), ('mendoza', 'Mendoza'), ('cordoba', 'Córdoba'),
                   ('pba', 'Provincia de Buenos Aires'), ('caba', 'Ciudad de Buenos Aires'),
                   ('nacion', 'Justicia nacional y federal')) a (codigo, ambito)
     where a.codigo not in (select jurisdiccion from propias)
  )
$$;

notify pgrst, 'reload schema';
