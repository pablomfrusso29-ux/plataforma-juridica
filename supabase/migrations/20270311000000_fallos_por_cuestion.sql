-- Los fallos se buscan por cada cuestión del caso (una defensa, un punto del
-- reclamo) y con las expresiones que usa una sentencia: «contrato a plazo fijo»
-- tiene que estar escrita así, no alcanza con que las palabras anden sueltas por
-- el texto. Antes, un fallo largo de otra materia pasaba porque las tenía a todas,
-- y ocupaba el lugar de uno que sí trataba el tema.
--
-- Trae los mejores de cada grupo: los que obligan en el caso, los de la Nación y
-- los de otras provincias. «rama» son las expresiones que tiene cualquier fallo de
-- esa materia (en un despido, «contrato de trabajo»): sin alguna, no entra, para que
-- «plazo fijo» no traiga depósitos bancarios. Si las expresiones aparecen en menos
-- de cinco fallos, valen también los que tienen todas sus palabras en una página.

create or replace function public.buscar_fallos_por_cuestion(
  p_usuario uuid, p_problema_id uuid, expresiones text[], palabras text default null, rama text[] default null, voces integer[] default null, por_grupo integer default 6)
returns table (
  fallo_id text, tribunal text, fecha date, caratula text, cita text, url text, pagina integer, texto text,
  texto_calidad text, puntaje real, jurisdiccion text, grupo text, con_paginas boolean, resumen text
)
language plpgsql
stable
set search_path = ''
set enable_seqscan = off
as $$
declare
  ajenos text[];
  frases tsquery[];
  todas tsquery[];
  juntas tsquery;
  sueltas tsquery;
  con_palabras tsquery;
  de_rama tsquery;
  rama_palabras tsquery;
  materias text[];
begin
  if not exists (select 1 from public.fallos_prueba_lectores l where l.user_id = p_usuario) then return; end if;
  ajenos := public.ambitos_ajenos(p_problema_id);

  select array_agg(x.frase order by x.n), array_agg(x.y_todas order by x.n) into frases, todas
  from (
    select e.n, phraseto_tsquery('spanish', public.f_unaccent(e.t)) as frase, plainto_tsquery('spanish', public.f_unaccent(e.t)) as y_todas
    from unnest(expresiones) with ordinality e(t, n) where e.n <= 6
  ) x where numnode(x.frase) > 0;
  if frases is null then return; end if;
  select string_agg('(' || f::text || ')', ' | ')::tsquery into juntas from unnest(frases) f;
  select string_agg('(' || f::text || ')', ' | ')::tsquery into con_palabras from unnest(todas) f;
  select string_agg('(' || x.f::text || ')', ' | ')::tsquery, string_agg('(' || x.y_todas::text || ')', ' | ')::tsquery into de_rama, rama_palabras
  from (select phraseto_tsquery('spanish', public.f_unaccent(r)) as f, plainto_tsquery('spanish', public.f_unaccent(r)) as y_todas from unnest(rama) r) x where numnode(x.f) > 0;
  -- Lo procesal es de cualquier juicio: no dice de qué materia es el fallo.
  select array_agg(distinct v.materia) into materias from public.voces v where v.id = any (voces) and v.materia !~* '^procesal';

  if de_rama is not null then con_palabras := con_palabras && rama_palabras; end if;

  select string_agg(quote_literal(l), ' | ')::tsquery into sueltas
  from unnest(tsvector_to_array(to_tsvector('spanish', public.f_unaccent(coalesce(palabras, '') || ' ' || array_to_string(expresiones, ' '))))) l;

  return query
  with total as (select count(*)::numeric as n from public.fallos_prueba),
  -- Cuanto más rara la palabra, más distingue un fallo de otro.
  pesos as materialized (
    select l as palabra, quote_literal(l)::tsquery as tq,
      ln(1 + t.n / (1 + (select count(*) from public.fallos_prueba f where f.busqueda_corta @@ quote_literal(l)::tsquery)))::real as peso
    from unnest(tsvector_to_array(to_tsvector('spanish', public.f_unaccent(coalesce(palabras, '') || ' ' || array_to_string(expresiones, ' '))))) l
    cross join total t
  ),
  suma as (select greatest(sum(peso), 0.001) as peso from pesos),
  -- Con las palabras en cualquier orden alcanza el índice. Mirar si están juntas obliga a
  -- leer cada fallo: se hace abajo, con los mejores.
  directos as materialized (
    select f.id, f.fecha, f.tribunal, f.jurisdiccion, f.busqueda_corta
    from public.fallos_prueba f where f.busqueda @@ con_palabras
  ),
  -- Qué parte de sus voces es de la materia del caso, y cuántas de las del caso tiene.
  de_materia as materialized (
    select x.fallo_id as id, avg((v.materia = any (materias))::integer)::real as parte,
      count(*) filter (where x.voz_id = any (voces))::real / cardinality(voces) as mismas
    from directos d
    join public.fallos_prueba_voces x on x.fallo_id = d.id
    join public.voces v on v.id = x.voz_id and v.materia !~* '^procesal'
    group by x.fallo_id
  ),
  -- Primero con lo que está a mano: el resumen y las voces del tribunal, su jerarquía y la fecha.
  primeros as materialized (
    select d.id, d.fecha, z.grupo, n.nota, row_number() over (partition by z.grupo order by n.nota desc, d.fecha desc, d.id) as puesto
    from directos d
    cross join lateral (select case when d.jurisdiccion = 'Nación' then 'nacion'
      when public.es_de_otra_jurisdiccion(d.jurisdiccion, ajenos) then 'otra' else 'local' end as grupo) z
    left join de_materia v on v.id = d.id
    cross join lateral (select (
      -- Si el resumen trata una de las expresiones, el fallo es sobre eso.
      case when exists (select 1 from unnest(todas) t where d.busqueda_corta @@ t) then 1 else 0 end
      + coalesce((select sum(p.peso) from pesos p where d.busqueda_corta @@ p.tq) / (select s.peso from suma s), 0)
      + 0.6 * coalesce(v.parte, 0) + 0.3 * coalesce(v.mismas, 0)
      + case when d.tribunal ~ '^(Suprema Corte|Superior Tribunal|Tribunal Superior|Corte Suprema)' then 0.2 else 0 end
      + case when d.fecha >= current_date - interval '8 years' then 0.1 else 0 end)::real as nota) n
  ),
  revisados as materialized (
    select p.id, p.fecha, p.grupo, p.nota, f.busqueda @@ juntas and (de_rama is null or f.busqueda @@ de_rama) as escrita
    from primeros p join public.fallos_prueba f on f.id = p.id
    where p.puesto <= case p.grupo when 'local' then 120 else 60 end
  ),
  puestos as materialized (
    select v.id, v.grupo, v.nota, v.escrita, row_number() over (partition by v.grupo order by v.escrita desc, v.nota desc, v.fecha desc, v.id) as puesto
    from revisados v
    where v.escrita or (select count(*) from revisados x where x.escrita) < 5
  ),
  -- Después, con el texto: en qué página lo trata y con cuántas de las otras palabras.
  por_pagina as materialized (
    select o.id, o.grupo, o.nota, g.pagina, g.texto,
      (select count(*) from unnest(frases) f where i.b @@ f) as cuantas,
      ((select coalesce(sum(p.peso), 0) / (select s.peso from suma s) from pesos p where i.b @@ p.tq)
        + case when i.b @@ de_rama then 0.3 else 0 end)::real as parecido,
      ts_rank_cd(i.b, sueltas, 1) as densidad
    from puestos o
    join public.fallos_prueba_paginas g on g.fallo_id = o.id
    cross join lateral (select to_tsvector('spanish', public.f_unaccent(g.texto)) as b offset 0) i
    where o.puesto <= 12 and (i.b @@ juntas or (not o.escrita and exists (select 1 from unnest(todas) t where i.b @@ t)))
  ),
  mejores as (
    select x.*, row_number() over (partition by x.id order by x.cuantas + 2 * x.parecido desc, x.densidad desc, x.pagina) as cual from por_pagina x
  ),
  finales as (
    select m.*, (m.nota + m.parecido)::real as nota_final,
      row_number() over (partition by m.grupo order by m.nota + m.parecido desc, m.id) as lugar
    from mejores m where m.cual = 1
  )
  select f.id, f.tribunal, f.fecha, f.caratula, f.cita, f.url, c.pagina, c.texto, f.texto_calidad, c.nota_final,
    f.jurisdiccion, c.grupo, f.con_paginas, coalesce(f.resumen_oficial, f.resultado_oficial)
  from finales c join public.fallos_prueba f on f.id = c.id
  where c.lugar <= greatest(1, least(coalesce(por_grupo, 6), 20))
  order by c.nota_final desc, f.fecha desc, f.id;
end $$;

revoke execute on function public.buscar_fallos_por_cuestion(uuid, uuid, text[], text, text[], integer[], integer) from public, anon, authenticated;
grant execute on function public.buscar_fallos_por_cuestion(uuid, uuid, text[], text, text[], integer[], integer) to service_role;
