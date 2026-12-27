-- Leyes de otras provincias en la Biblioteca: la búsqueda que usa el tablero trae
-- las normas de una sola provincia, además de las nacionales. Sin indicarla
-- busca en Tierra del Fuego, como hasta ahora: así un caso de acá no recibe como
-- aplicable una ley de Mendoza. No borra ni cambia datos.
--
-- Los datos se arman con scripts/normas-provincias-desde-argentina.py. ESTA
-- MIGRACIÓN VA ANTES QUE LOS DATOS.

-- Con un parámetro más es otra función: si quedaran las dos, la llamada de
-- siempre sería ambigua.
drop function if exists public.buscar_biblioteca(text, text[], integer[], integer);

-- «jurisdiccion»: los códigos de los expedientes (tdf, mendoza, cordoba, pba,
-- caba), «nacion» para no traer ninguna provincia, o «todas».
create function public.buscar_biblioteca(q text default null, clases text[] default null, voces integer[] default null, limite integer default 20, jurisdiccion text default 'tdf')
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
  -- Ámbitos provinciales que no son los de la búsqueda.
  ajenos text[] := case when buscar_biblioteca.jurisdiccion = 'todas' then '{}' else array(
    select a.ambito
      from (values ('tdf', 'Tierra del Fuego'), ('mendoza', 'Mendoza'), ('cordoba', 'Córdoba'),
                   ('pba', 'Provincia de Buenos Aires'), ('caba', 'Ciudad de Buenos Aires')) a (codigo, ambito)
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

grant execute on function public.buscar_biblioteca(text, text[], integer[], integer, text) to authenticated, service_role;

notify pgrst, 'reload schema';
