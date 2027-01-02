-- La búsqueda de fallos del análisis tarda menos. Con 93.000 fallos, algunas
-- cuestiones con palabras comunes («responsabilidad del Estado») pasaban los 8
-- segundos, la base las cortaba y el análisis seguía sin esos fallos.
--
-- Cambia cómo se calcula, no qué se busca ni con qué criterio se ordena.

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
  alguna tsquery;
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
  alguna := con_palabras;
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
    select f.id, f.fecha, f.tribunal, f.jurisdiccion
    from public.fallos_prueba f where f.busqueda @@ con_palabras and f.sin_efecto is null
  ),
  -- Qué dice cada resumen lo contesta el índice, de una vez para todos. Abrir el resumen
  -- de cada fallo, palabra por palabra, llevaba 10 segundos con 40.000 fallos.
  del_resumen as materialized (
    select f.id, sum(p.peso::double precision)::real as peso
    from pesos p join public.fallos_prueba f on f.busqueda_corta @@ p.tq group by f.id
  ),
  del_tema as materialized (
    select f.id from public.fallos_prueba f where f.busqueda_corta @@ alguna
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
    left join del_resumen r on r.id = d.id
    left join del_tema e on e.id = d.id
    cross join lateral (select (
      -- Si el resumen trata una de las expresiones, el fallo es sobre eso.
      case when e.id is not null then 1 else 0 end
      + coalesce(r.peso / (select s.peso from suma s), 0)
      -- Sin voces cargadas no se sabe la materia: ni suma todo ni lo manda al fondo.
      + 0.6 * coalesce(v.parte, 0.7) + 0.3 * coalesce(v.mismas, 0.3)
      + case when d.tribunal ~ '^(Suprema Corte|Superior Tribunal|Tribunal Superior|Corte Suprema)' then 0.2 else 0 end
      + case when d.fecha >= current_date - interval '8 years' then 0.1 else 0 end)::real as nota) n
  ),
  revisados as materialized (
    select p.id, p.fecha, p.grupo, (p.nota + 1.5 * d.veces / (d.veces + 0.4))::real as nota, f.busqueda @@ juntas and (de_rama is null or f.busqueda @@ de_rama) as escrita
    from primeros p
    -- Con «offset 0» busca solo estos por su id: si no, recorría la Biblioteca entera.
    cross join lateral (select g.busqueda from public.fallos_prueba g where g.id = p.id offset 0) f
    -- Cuánto habla del tema: uno que lo desarrolla va antes que uno que lo nombra una vez.
    cross join lateral (select ts_rank_cd(f.busqueda, juntas) as veces) d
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
