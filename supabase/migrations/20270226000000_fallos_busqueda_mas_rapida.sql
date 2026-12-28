-- La búsqueda de fallos volvía a procesar el texto de cada página una vez por
-- cada palabra buscada. Ahora lo hace una sola vez y trae los mismos resultados,
-- entre tres y cinco veces más rápido. Lo único que cambia son los dos «offset 0».

create or replace function public.buscar_fallos_prueba(q text default null, voz integer default null, limite integer default 60, lugar text default null)
returns table (
  id text, caratula text, tribunal text, fecha date, tipo text, numero integer, tema text, voces_oficiales text,
  por text, pagina integer, extracto text, jurisdiccion text, con_paginas boolean, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
set enable_seqscan = off
as $$
declare
  texto_q text := nullif(btrim(q), '');
  tope constant integer := least(greatest(coalesce(limite, 60), 1), 200);
  -- Palabras que no distinguen un fallo de otro.
  vacias constant text[] := string_to_array(public.clave_de_nombre(
    'fallo fallos caso causa autos caratula sentencia corte csjn tsj suprema tribunal contra del los las por con otro otra otros otras '
    || 'despido despidos ordinario juicio sociedad anonima srl sas recurso extraordinario provincial '
    || 'sin para sobre danos perjuicios amparo queja accion inconstitucionalidad denegado'), ' ');
  palabras_q text[];
  iniciales text;
  consulta tsquery;
  sueltas tsquery;
  por_clave tsquery;
  por_partes tsquery;
  cuantos bigint;
begin
  if not public.leo_los_fallos() then return; end if;

  if texto_q is null then
    select count(*) into cuantos from public.fallos_prueba f
    where (voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = f.id and v.voz_id = voz))
      and (lugar is null or f.jurisdiccion = lugar);
    return query
    select f.id, f.caratula, f.tribunal, f.fecha, f.tipo, f.numero, f.tema, f.voces_oficiales, 'todos'::text, null::integer, null::text,
      f.jurisdiccion, f.con_paginas, cuantos
    from public.fallos_prueba f
    where (voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = f.id and v.voz_id = voz))
      and (lugar is null or f.jurisdiccion = lugar)
    order by f.fecha desc, f.id
    limit tope;
    return;
  end if;

  select coalesce(array_agg(distinct w), '{}') into palabras_q
  from unnest(string_to_array(public.clave_de_nombre(texto_q), ' ')) w
  where length(w) >= 3 and w <> all (vacias);

  -- «V., J. E.»: solo iniciales, como las publicó el tribunal.
  if public.f_unaccent(texto_q) ~* '^\s*([a-z][\s.,]+)*[a-z][\s.,]*$' and texto_q ~ '[[:alpha:]].*[[:alpha:]]' then
    iniciales := lower(regexp_replace(public.f_unaccent(texto_q), '[^A-Za-z]', '', 'g'));
    palabras_q := '{}';
  else
    consulta := websearch_to_tsquery('spanish', public.f_unaccent(texto_q));
    if numnode(consulta) = 0 then consulta := null; end if;
  end if;
  -- La misma búsqueda con cualquiera de las palabras, para elegir la página y marcarla.
  if consulta is not null then
    select string_agg(quote_literal(l), ' | ')::tsquery into sueltas
    from unnest(tsvector_to_array(to_tsvector('spanish', public.f_unaccent(texto_q)))) l;
  end if;
  if cardinality(palabras_q) > 0 then
    select string_agg(quote_literal(w), ' & ')::tsquery into por_clave from unnest(palabras_q) w;
    -- Cada palabra buscada, con las parecidas que existen en algún nombre. Si a una no se parece ninguna, no hay nombre.
    select case when bool_and(x.parecidas is not null) then string_agg('(' || x.parecidas || ')', ' & ')::tsquery end into por_partes
    from unnest(palabras_q) w
    left join lateral (
      select string_agg(quote_literal(p.palabra), ' | ') as parecidas
      from public.fallos_prueba_palabras p where public.parecido_de_nombre(p.palabra, w) is not null
    ) x on true;
  end if;

  return query
  with parecidos as materialized (
    -- Todas las palabras buscadas tienen que parecerse a alguna del nombre.
    select h.id, (
      select min(m.nota) from (
        select max(public.parecido_de_nombre(n, w)) as nota
        from unnest(palabras_q) w, unnest(tsvector_to_array(h.busqueda_partes)) n group by w
      ) m) as nota
    from public.fallos_prueba h
    where h.busqueda_partes @@ por_partes
      and (voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = h.id and v.voz_id = voz))
      and (lugar is null or h.jurisdiccion = lugar)
    union
    select b.id, 1.0
    from public.fallos_prueba b, regexp_split_to_table(b.partes, '\s+(?:[cC]/|contra\M)\s*') parte
    where iniciales is not null and b.por_nombre
      and (voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = b.id and v.voz_id = voz))
      and (lugar is null or b.jurisdiccion = lugar)
      and starts_with(lower(regexp_replace(public.f_unaccent(parte), '[^A-Za-z]', '', 'g')), iniciales)
      and parte ~ '^\s*[[:alpha:]]\.'
  ),
  -- Si alguno coincide de verdad, los que apenas se parecen sobran.
  con_nombre as (
    select x.id, x.nota from parecidos x
    where x.nota >= 0.9 or not exists (select 1 from parecidos y where y.nota >= 0.9)
  ),
  directos as materialized (
    select f.id, f.fecha from public.fallos_prueba f
    where f.busqueda @@ consulta
      and (voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = f.id and v.voz_id = voz))
      and (lugar is null or f.jurisdiccion = lugar)
  ),
  citan as materialized (
    select f.id from public.fallos_prueba f
    where f.busqueda_nombres @@ por_clave and f.por_nombre
      and (voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = f.id and v.voz_id = voz))
      and (lugar is null or f.jurisdiccion = lugar)
  ),
  en_resumen as materialized (
    select f.id from public.fallos_prueba f where f.busqueda_corta @@ consulta
  ),
  -- Puntuar obliga a leer el índice de cada fallo: con muchos, van los que lo traen en el resumen y los más nuevos.
  a_puntuar as materialized (
    select d.id from directos d left join en_resumen r on r.id = d.id
    order by r.id is null, d.fecha desc, d.id limit 400
  ),
  puntuados as materialized (
    select f.id, ts_rank(f.busqueda, consulta) as nota from a_puntuar a join public.fallos_prueba f on f.id = a.id
  ),
  con_texto as (
    select coalesce(d.id, c.id) as id, d.id is not null as directa, coalesce(p.nota, 0) as nota
    from directos d full join citan c on c.id = d.id
    left join puntuados p on p.id = d.id
  ),
  elegidos as materialized (
    select coalesce(n.id, t.id) as id, n.nota as nota_nombre, t.directa, coalesce(t.nota, 0) as nota_texto,
      count(*) over () as total
    from con_nombre n full join con_texto t on t.id = n.id
    order by n.nota desc nulls last, t.directa desc nulls last, t.nota desc nulls last, 1
    limit tope
  )
  select b.id, b.caratula, b.tribunal, b.fecha, b.tipo, b.numero, b.tema, b.voces_oficiales,
    case when e.nota_nombre is not null then 'nombre' else 'texto' end,
    p.pagina, p.extracto, b.jurisdiccion, b.con_paginas, e.total
  from elegidos e
  join public.fallos_prueba b on b.id = e.id
  left join lateral (
    select g.pagina, ts_headline('simple', g.texto, marca.palabras,
      'StartSel=⟦, StopSel=⟧, MaxWords=38, MinWords=22, MaxFragments=1') as extracto
    from (
      -- La página donde está todo lo buscado; si no, donde más aparece.
      select x.pagina, x.texto from public.fallos_prueba_paginas x
      cross join lateral (
        select case when e.directa then to_tsvector('spanish', public.f_unaccent(x.texto))
          else to_tsvector('simple', public.clave_de_nombre(public.con_mayuscula(x.texto))) end as b
        offset 0 -- Cada página se procesa una sola vez.
      ) i
      where x.fallo_id = e.id and i.b @@ case when e.directa then sueltas else por_clave end
      order by e.directa and i.b @@ consulta desc, case when e.directa then ts_rank(i.b, sueltas) end desc, x.pagina
      limit 1
    ) g
    cross join lateral (
      -- Se marcan las palabras tal como están escritas en el fallo.
      select string_agg(distinct quote_literal(lower(m[1])), ' | ')::tsquery as palabras
      from regexp_matches(g.texto, '([[:alpha:]]{3,})', 'g') m
      where case when e.directa then to_tsvector('spanish', public.f_unaccent(m[1])) @@ sueltas
        else public.clave_de_nombre(m[1]) = any (palabras_q) end
    ) marca
  ) p on e.nota_nombre is null
  order by e.nota_nombre desc nulls last, e.directa desc nulls last, e.nota_texto desc, b.fecha desc, b.id;
end $$;

create or replace function public.buscar_fallos_de_la_base(
  p_usuario uuid, p_problema_id uuid, q text, voces integer[] default null, limite integer default 8)
returns table (
  fallo_id text, tribunal text, fecha date, caratula text, cita text, url text, pagina integer, texto text,
  pasaje text, regla text, lado text, verificado boolean, texto_calidad text, puntaje real,
  jurisdiccion text, grupo text, con_paginas boolean, resumen text
)
language plpgsql
stable
set search_path = ''
set enable_seqscan = off
as $$
declare
  ajenos text[];
begin
  if not exists (select 1 from public.fallos_prueba_lectores l where l.user_id = p_usuario) then return; end if;
  ajenos := public.ambitos_ajenos(p_problema_id);

  return query
  with total as (select count(*)::numeric as n from public.fallos_prueba),
  palabras as materialized (
    select l as palabra, quote_literal(l)::tsquery as tq
    from unnest(tsvector_to_array(to_tsvector('spanish', public.f_unaccent(coalesce(q, ''))))) l
  ),
  aciertos as materialized (
    select w.palabra, f.id from palabras w join public.fallos_prueba f on f.busqueda @@ w.tq
  ),
  en_resumen as materialized (
    select w.palabra, f.id from palabras w join public.fallos_prueba f on f.busqueda_corta @@ w.tq
  ),
  pesos as materialized (
    -- Una palabra que no está en ningún fallo también cuenta: baja el parecido.
    select w.palabra, w.tq, ln(1 + t.n / (1 + (select count(*) from aciertos a where a.palabra = w.palabra)))::real as peso
    from palabras w cross join total t
  ),
  suma as (select sum(peso) as peso from pesos),
  con_voz as materialized (
    -- Ninguna está validada: pesan menos que las validadas de «fallos».
    select x.fallo_id as id, (0.6 * count(*) / cardinality(voces))::real as parte
    from public.fallos_prueba_voces x where x.voz_id = any (voces) group by x.fallo_id
  ),
  del_resumen as materialized (
    select r.id, (sum(p.peso) / (select s.peso from suma s))::real as parte
    from en_resumen r join pesos p using (palabra) group by r.id
  ),
  del_fallo as (
    select a.id, (sum(p.peso) / (select s.peso from suma s))::real as parecido
    from aciertos a join pesos p using (palabra) group by a.id
  ),
  -- Para no leer miles de textos: los mejores de cada grupo según los índices.
  posibles as materialized (
    select y.* from (
      select d.id, z.grupo, coalesce(v.parte, 0) as voz, coalesce(r.parte, 0) as corta,
        row_number() over (partition by z.grupo
          order by d.parecido + 0.5 * coalesce(v.parte, 0) + 0.5 * coalesce(r.parte, 0) desc, f.fecha desc, f.id) as puesto
      from del_fallo d
      join public.fallos_prueba f on f.id = d.id
      cross join lateral (select case when f.jurisdiccion = 'Nación' then 'nacion'
        when public.es_de_otra_jurisdiccion(f.jurisdiccion, ajenos) then 'otra' else 'local' end as grupo) z
      left join con_voz v on v.id = d.id
      left join del_resumen r on r.id = d.id
      where d.parecido >= 0.55 or (d.parecido >= 0.35 and v.id is not null)
    ) y
    where y.puesto <= 15
      -- Los que ya están en «fallos» los trae buscar_fallos.
      and not exists (select 1 from public.fallos o where o.id = y.id)
  ),
  por_pagina as materialized (
    select o.id, o.grupo, o.voz, o.corta, g.pagina, g.texto,
      (select coalesce(sum(p.peso), 0) / (select s.peso from suma s) from pesos p where i.b @@ p.tq)::real as parecido
    from posibles o
    join public.fallos_prueba_paginas g on g.fallo_id = o.id
    -- El «offset 0» hace que cada página se procese una sola vez, y no una por palabra buscada.
    cross join lateral (select to_tsvector('spanish', public.f_unaccent(g.texto)) as b offset 0) i
  ),
  puestas as (
    select x.*, (x.parecido + 0.5 * x.voz + 0.2 * x.corta)::real as nota,
      row_number() over (partition by x.id order by x.parecido desc, x.pagina) as puesto
    from por_pagina x
    where x.parecido >= case when x.voz > 0 or x.corta >= 0.5 then 0.35 else 0.55 end
  ),
  ordenadas as (
    select p.*, max(p.nota) over (partition by p.id) as nota_fallo from puestas p where p.puesto <= 2
  ),
  cortadas as (
    select o.*, row_number() over (partition by o.grupo order by o.nota_fallo desc, o.id, o.puesto) as lugar_en_grupo from ordenadas o
  )
  select f.id, f.tribunal, f.fecha, f.caratula, f.cita, f.url, c.pagina, c.texto,
    null::text, null::text, null::text, false, f.texto_calidad, c.nota_fallo, f.jurisdiccion, c.grupo, f.con_paginas,
    coalesce(f.resumen_oficial, f.resultado_oficial)
  from cortadas c join public.fallos_prueba f on f.id = c.id
  where c.lugar_en_grupo <= greatest(1, least(coalesce(limite, 8), 20))
  order by c.nota_fallo desc, f.fecha desc, f.id, c.puesto;
end $$;
