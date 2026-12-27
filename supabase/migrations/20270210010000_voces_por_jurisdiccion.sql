-- Las fuentes que se sugieren por voces respetan la jurisdicción del caso.
--
-- Las leyes de Mendoza, Córdoba, Buenos Aires y la Ciudad de Buenos Aires llevan
-- voces del mismo tesauro. Sin este filtro, un problema de Tierra del Fuego
-- recibiría el código procesal de Mendoza como norma aplicable.

-- Ámbitos provinciales que no son los del problema: la jurisdicción sale de los
-- expedientes del caso; si todavía no hay, de la del perfil de quien lo cargó.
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
                   ('pba', 'Provincia de Buenos Aires'), ('caba', 'Ciudad de Buenos Aires')) a (codigo, ambito)
     where a.codigo not in (select jurisdiccion from propias)
  )
$$;

revoke execute on function public.ambitos_ajenos(uuid) from public, anon, authenticated;

create or replace function public.fuentes_por_voces(p_problema_id uuid, p_voces integer[])
returns table (
  fuente_tipo text, fuente_id text, clase text, titulo text, organo text, fecha date, url text,
  detalle text, resultado text, voces text[], coincidencias integer, en_texto boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ajenos text[] := public.ambitos_ajenos(p_problema_id);
begin
  if not public.es_mi_problema(p_problema_id) then
    raise exception 'El problema no existe o no es tuyo.' using errcode = '42501';
  end if;
  return query
  with elegidas as materialized (
    select v.id, v.nombre, v.sinonimos from public.voces v where v.activa and v.id = any (p_voces)
  ),
  enlaces as materialized (
    select fv.fuente_tipo as tipo, fv.fuente_id as id, array_agg(e.nombre order by e.nombre) as nombres,
           count(*) filter (where fv.estado = 'validada') as validadas
    from public.fuente_voces fv
    join elegidas e on e.id = fv.voz_id
    where fv.estado <> 'descartada'
    group by 1, 2
  ),
  de_guia as materialized (
    select a.id, to_tsvector('spanish', public.f_unaccent(coalesce(a.epigrafe, '') || ' ' || a.texto_vigente)) as texto
    from public.biblioteca_articulos a
    where a.texto_vigente is not null
      and a.id in (select unnest(g.articulos) from public.guia_del_problema(p_problema_id) g)
  ),
  -- Un sinónimo de una sola palabra aparece en demasiados textos.
  terminos as materialized (
    select e.nombre, phraseto_tsquery('spanish', public.f_unaccent(x)) as q
    from elegidas e, unnest(array[e.nombre] || e.sinonimos) x
    where x = e.nombre or x like '% %'
  ),
  en_guia as (
    select d.id, coalesce(array_agg(distinct t.nombre) filter (where t.nombre is not null), '{}') as nombres
    from de_guia d left join terminos t on numnode(t.q) > 0 and d.texto @@ t.q
    group by d.id
  ),
  todas as (
    select l.tipo, l.id, l.nombres, l.validadas, false as por_texto from enlaces l
    union all
    select 'articulo', g.id, g.nombres, 0, cardinality(g.nombres) > 0 from en_guia g
    where not exists (select 1 from enlaces l where l.tipo = 'articulo' and l.id = g.id)
  ),
  filas as (
    -- El Código Civil y Comercial va con su texto oficial, como norma.
    select t.tipo, t.id, 'Normativa'::text as clase,
      'CCyC, art. ' || c.articulo || coalesce('. ' || c.epigrafe, '') as titulo, null::text as organo, null::date as fecha,
      c.fuente_url as url, c.texto as detalle, null::text as resultado, 4 as jerarquia, t.nombres, t.validadas, t.por_texto
    from todas t join public.ccyc_articulos c on c.articulo::text = t.id
    where t.tipo = 'ccyc'
    union all
    select t.tipo, t.id, b.clase, b.titulo, b.organo, b.fecha, coalesce(a.url, case when b.enlace_publico then b.url end), b.resumen, null,
      b.jerarquia, t.nombres, t.validadas, t.por_texto
    from todas t join public.biblioteca_fuentes b on b.tipo = t.tipo and b.fuente_id = t.id
    -- El enlace del artículo abre el texto oficial en su página.
    left join public.biblioteca_articulos a on t.tipo = 'articulo' and a.id = t.id
    where t.tipo in ('norma', 'articulo', 'referencia')
      and (t.tipo = 'referencia' or b.organo is null or b.organo <> all (ajenos))
    union all
    -- Los fallos, con quién ganó y por qué, de su ficha.
    select t.tipo, t.id, 'Fallos', f.caratula, f.tribunal, f.fecha, f.url, k.por_que, k.resultado,
      null, t.nombres, t.validadas, t.por_texto
    from todas t
    join public.fallos f on f.id = t.id and f.controlado_el is not null
    left join public.fallo_fichas k on k.fallo_id = f.id
    where t.tipo = 'fallo'
  ),
  puestas as (
    select x.*, row_number() over (
      partition by x.clase
      order by cardinality(x.nombres) desc, x.por_texto, x.validadas desc, x.jerarquia nulls last, x.fecha desc nulls last, x.titulo
    ) as puesto
    from filas x
    where not public.fuera_de_los_analisis(x.tipo, x.id)
  )
  select x.tipo, x.id, x.clase, x.titulo, x.organo, x.fecha, x.url,
    case when length(btrim(regexp_replace(x.detalle, '\s+', ' ', 'g'))) > 280
      then left(btrim(regexp_replace(x.detalle, '\s+', ' ', 'g')), 280) || '…'
      else btrim(regexp_replace(x.detalle, '\s+', ' ', 'g')) end,
    x.resultado, x.nombres, cardinality(x.nombres), x.por_texto
  from puestas x
  where x.puesto <= 200
  order by array_position(array['Normativa', 'Precedentes', 'Fallos', 'Doctrina'], x.clase), x.puesto;
end;
$$;
