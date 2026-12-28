-- Todos los fallos en una sola biblioteca, también para el análisis (pedido de
-- Pablo del 28/12/2026: «pasa todo a la app, no la apartes»).
--
-- La base con texto completo sigue en las tablas fallos_prueba*, que ven solo
-- las cuentas anotadas en fallos_prueba_lectores: el nombre quedó de cuando era
-- una prueba. Lo que cambia:
--   · entran Tierra del Fuego y la Ciudad de Buenos Aires;
--   · la búsqueda aguanta decenas de miles de fallos: elige con los índices y
--     recién después lee los textos;
--   · «Resolver un caso» y las fuentes por voces también los usan, sabiendo de
--     qué jurisdicción es cada uno, y solo en los problemas de quien puede verlos.

alter table public.fallos_prueba
  drop constraint fallos_prueba_jurisdiccion_check,
  add constraint fallos_prueba_jurisdiccion_check check (
    jurisdiccion in ('Tierra del Fuego', 'Nación', 'Buenos Aires', 'Ciudad de Buenos Aires', 'Córdoba', 'Mendoza')),
  -- ocr: leído de una imagen, puede tener errores.
  add column texto_calidad text not null default 'digital' check (texto_calidad in ('digital', 'ocr')),
  -- Tema, voces y resumen, sin el texto: para saber si trata de eso o apenas lo nombra.
  add column busqueda_corta tsvector,
  -- Cómo suenan las palabras del nombre; vacío en los que no se buscan por persona.
  add column busqueda_partes tsvector;

-- Todas las palabras que aparecen en los nombres, para encontrar las parecidas.
create table public.fallos_prueba_palabras (palabra text primary key);
alter table public.fallos_prueba_palabras enable row level security;
revoke all on public.fallos_prueba_palabras from anon, authenticated;
grant all on public.fallos_prueba_palabras to service_role;

create or replace function public.indexar_fallo_prueba(p_id text)
returns void
language sql
set search_path = ''
as $$
  update public.fallos_prueba f set
    -- Los que no se buscan por persona tampoco se encuentran por el apellido en el texto.
    busqueda = ts_delete(c.corta || to_tsvector('spanish', public.f_unaccent(t.texto)), c.sin),
    busqueda_corta = strip(ts_delete(c.corta, c.sin)),
    busqueda_nombres = strip(to_tsvector('simple', public.clave_de_nombre(public.con_mayuscula(t.texto)))),
    busqueda_partes = case when f.por_nombre
      then strip(to_tsvector('simple', public.clave_de_nombre(f.partes || ' ' || array_to_string(f.nombres, ' ')))) end
  from (select string_agg(texto, ' ' order by pagina) as texto from public.fallos_prueba_paginas where fallo_id = p_id) t,
    (select
      setweight(to_tsvector('spanish', public.f_unaccent(concat_ws(' ', x.tema, x.voces_oficiales))), 'A')
        || setweight(to_tsvector('spanish', public.f_unaccent(concat_ws(' ', x.resultado, x.resumen_oficial, x.resultado_oficial))), 'B') as corta,
      case when x.por_nombre then '{}' else tsvector_to_array(to_tsvector('spanish', public.f_unaccent(x.partes))) end as sin
      from public.fallos_prueba x where x.id = p_id) c
  where f.id = p_id;
  insert into public.fallos_prueba_palabras
  select unnest(tsvector_to_array(busqueda_partes)) from public.fallos_prueba where id = p_id
  on conflict do nothing;
$$;

/** Si la cuenta que pregunta puede ver la base de fallos con texto completo. */
create function public.leo_los_fallos()
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.fallos_prueba_lectores where user_id = (select auth.uid()))
$$;

/** Si un fallo es de una provincia que no es la del problema (los de la Nación nunca lo son). */
create function public.es_de_otra_jurisdiccion(p_jurisdiccion text, p_ajenos text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_jurisdiccion when 'Buenos Aires' then 'Provincia de Buenos Aires' else p_jurisdiccion end = any (p_ajenos)
$$;

/** Cuánto se parece una palabra de un nombre a la buscada, ya pasadas por clave_de_nombre. Vacío si no se parece. */
create function public.parecido_de_nombre(n text, w text)
returns numeric
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when n = w then 1.0
    when length(w) >= 4 and starts_with(n, w) then 0.9
    when length(w) >= 8 and extensions.levenshtein_less_equal(n, w, 2) <= 2 then 0.6
    when length(w) between 5 and 7 and extensions.levenshtein_less_equal(n, w, 1) <= 1 then 0.7
  end
$$;

/**
 * Busca por nombre (carátula o nombre conocido) aunque esté mal escrito, y por
 * palabras en el texto. Cada fallo sale una sola vez, primero los que coinciden
 * por nombre. Sin texto, lista los más nuevos. «total» cuenta todos los que
 * coinciden, aunque se devuelvan menos. El extracto marca lo encontrado con ⟦ ⟧.
 *
 * Corre con los permisos del dueño porque con las políticas por fila Postgres
 * no puede usar los índices de texto: por eso controla ella quién pregunta.
 * Sin lectura corrida: volver a leer el texto de miles de fallos es lo más lento.
 */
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

/**
 * Los fallos de la base con texto completo que pueden servir para una cuestión
 * de un problema, por página. Hasta «limite» páginas de cada grupo: los de la
 * jurisdicción del problema («local»), los de la Nación («nacion») y los de otras
 * provincias («otra»), que orientan pero no obligan. La llama solo el servidor;
 * si p_usuario no puede ver esta base, no trae nada.
 */
create function public.buscar_fallos_de_la_base(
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
    cross join lateral (select to_tsvector('spanish', public.f_unaccent(g.texto)) as b) i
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

-- Las dos bases juntas, para volver a leer un fallo que ya está en un tablero. Solo para el servidor.
create view public.fallos_todos with (security_invoker = true) as
  select id, tribunal, fecha, caratula, url, texto_calidad, paginas, null::text as jurisdiccion, true as con_paginas, null::text as resumen
  from public.fallos where controlado_el is not null
  union all
  select b.id, b.tribunal, b.fecha, b.caratula, b.url, b.texto_calidad,
    (select max(p.pagina) from public.fallos_prueba_paginas p where p.fallo_id = b.id),
    b.jurisdiccion, b.con_paginas, coalesce(b.resumen_oficial, b.resultado_oficial)
  from public.fallos_prueba b where not exists (select 1 from public.fallos f where f.id = b.id);
create view public.fallos_todos_paginas with (security_invoker = true) as
  select fallo_id, pagina, texto from public.fallo_paginas
  union all
  select p.fallo_id, p.pagina, p.texto from public.fallos_prueba_paginas p
  where not exists (select 1 from public.fallos f where f.id = p.fallo_id);
revoke all on public.fallos_todos, public.fallos_todos_paginas from public, anon, authenticated;
grant select on public.fallos_todos, public.fallos_todos_paginas to service_role;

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
  -- Los de la base de fallos con texto completo, solo para quien puede verla.
  -- Primero los que comparten más voces, después los que no son de otra provincia.
  de_la_base as materialized (
    select b.id, array_agg(e.nombre order by e.nombre) as nombres, public.es_de_otra_jurisdiccion(b.jurisdiccion, ajenos) as ajeno
    from elegidas e
    join public.fallos_prueba_voces x on x.voz_id = e.id
    join public.fallos_prueba b on b.id = x.fallo_id
    where public.leo_los_fallos() and not exists (select 1 from public.fallos o where o.id = b.id)
    group by b.id
    order by count(*) desc, 3, b.fecha desc, b.id
    limit 200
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
      0, t.nombres, t.validadas, t.por_texto
    from todas t
    join public.fallos f on f.id = t.id and f.controlado_el is not null
    left join public.fallo_fichas k on k.fallo_id = f.id
    where t.tipo = 'fallo'
    union all
    select 'fallo', d.id, 'Fallos', b.caratula, b.tribunal, b.fecha, b.url, coalesce(b.resumen_oficial, b.resultado_oficial, b.tema), null,
      case when d.ajeno then 2 else 1 end, d.nombres, 0::bigint, false
    from de_la_base d join public.fallos_prueba b on b.id = d.id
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

create or replace function public.marcar_fuente_por_voces(
  p_problema_id uuid, p_tipo text, p_fuente_id text, p_marca text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clave text := p_tipo || ':' || p_fuente_id;
  v_posicion text := case p_marca when 'a_favor' then 'a_favor' when 'en_contra' then 'en_contra' else 'neutra' end;
  v_decision text := case when p_marca = 'descartada' then 'descartada' when p_marca is null then null else 'aceptada' end;
  v_voces text;
  v_id uuid;
begin
  if not public.es_mi_problema(p_problema_id) then
    raise exception 'El problema no existe o no es tuyo.' using errcode = '42501';
  end if;
  if p_marca is not null and p_marca not in ('a_favor', 'en_contra', 'descartada') then
    raise exception 'Marca desconocida.' using errcode = '22023';
  end if;

  select f.id into v_id from public.problema_fuentes f where f.problema_id = p_problema_id and f.clave = v_clave;

  if p_marca is null then
    -- La que se sumó desde acá y no se trabajó se va; las demás quedan sin decidir.
    delete from public.problema_fuentes f
    where f.id = v_id and f.por_voces and f.cotejada_el is null
      and not exists (select 1 from public.argumento_fuentes a where a.fuente_id = f.id);
    update public.problema_fuentes set decision = null where id = v_id;
    return;
  end if;

  if v_id is not null then
    if p_marca = 'descartada' then
      delete from public.argumento_fuentes where fuente_id = v_id;
      update public.problema_fuentes set decision = v_decision where id = v_id;
    else
      update public.problema_fuentes set decision = v_decision, posicion = v_posicion where id = v_id;
    end if;
    return;
  end if;

  select string_agg(v.nombre, ', ' order by v.nombre) into v_voces
  from public.fuente_voces fv
  join public.problema_voces pv on pv.voz_id = fv.voz_id and pv.problema_id = p_problema_id
  join public.voces v on v.id = fv.voz_id and v.activa
  where fv.fuente_tipo = p_tipo and fv.fuente_id = p_fuente_id and fv.estado <> 'descartada';
  v_voces := coalesce('Voces en común: ' || v_voces || '.', 'La elegiste entre las normas de la materia.');

  insert into public.problema_fuentes (
    user_id, problema_id, clase, origen, fuente_tipo, fuente_id, norma_id, clave, titulo, cita, organo, fecha,
    url, enlace_publico, regla, texto, ccyc_articulo, jerarquia, pasaje, pagina, por_que, posicion, fuerza, orden,
    decision, por_voces
  )
  select auth.uid(), p_problema_id, x.clase, x.origen, p_tipo, p_fuente_id, x.norma_id, v_clave, x.titulo, x.cita, x.organo, x.fecha,
    x.url, x.url is not null, x.regla, x.texto, x.ccyc_articulo, x.jerarquia, x.pasaje, x.pagina,
    concat_ws(' ', x.explica, v_voces), v_posicion,
    case x.clase when 'Normativa' then 'vinculante' when 'Doctrina' then 'doctrinaria' else 'orientadora' end,
    coalesce((select max(f.orden) from public.problema_fuentes f where f.problema_id = p_problema_id), 0) + 1,
    v_decision, true
  from (
    select 'Normativa'::text as clase, 'ccyc'::text as origen, null::text as norma_id,
      'CCyC, art. ' || c.articulo || coalesce('. ' || c.epigrafe, '') as titulo,
      'Código Civil y Comercial de la Nación (Ley 26.994), art. ' || c.articulo as cita,
      null::text as organo, null::date as fecha, c.fuente_url as url, null::text as regla, c.texto, c.articulo::integer as ccyc_articulo,
      null::integer as jerarquia, null::text as pasaje, null::integer as pagina, null::text as explica
    from public.ccyc_articulos c where p_tipo = 'ccyc' and c.articulo::text = p_fuente_id
    union all
    select b.clase, 'biblioteca', b.norma_id, b.titulo, concat_ws(', ', b.organo, b.titulo), b.organo, b.fecha,
      coalesce(a.url, case when b.enlace_publico then b.url end),
      case when b.tipo = 'referencia' then b.resumen end,
      case when b.tipo = 'articulo' then b.resumen end,
      null, b.jerarquia, null, (substring(coalesce(a.url, b.url) from '#(?:.*&)?page=(\d+)'))::integer, null
    from public.biblioteca_fuentes b
    left join public.biblioteca_articulos a on b.tipo = 'articulo' and a.id = b.fuente_id
    where p_tipo in ('norma', 'articulo', 'referencia') and b.tipo = p_tipo and b.fuente_id = p_fuente_id
    union all
    -- El fallo se cita por la doctrina que decidió, con su pasaje literal y su página.
    select 'Fallos', 'biblioteca', null, f.caratula,
      f.tribunal || ', «' || f.caratula || '»' || coalesce(', expte. ' || f.expediente, '') || ', ' || to_char(f.fecha, 'DD/MM/YYYY')
        || coalesce(', Fallos: ' || f.coleccion, ''),
      f.tribunal, f.fecha, f.url || coalesce('#page=' || (d.x ->> 'pagina'), ''), null, null, null, null,
      d.x ->> 'pasaje', (d.x ->> 'pagina')::integer,
      concat_ws(' ', d.x ->> 'regla', case when f.texto_calidad = 'ocr' then 'El texto sale de un PDF escaneado: controlá el pasaje contra el documento.' end)
    from public.fallos f
    left join public.fallo_fichas k on k.fallo_id = f.id
    left join lateral (
      select i.x from jsonb_array_elements(k.doctrina) with ordinality as i (x, n)
      where i.x ->> 'origen' = 'mayoria'
      order by (i.x ->> 'decisiva' is distinct from 'false') desc, i.n
      limit 1
    ) d on true
    where p_tipo = 'fallo' and f.id = p_fuente_id and f.controlado_el is not null
    union all
    -- Los de la base con texto completo, solo para quien puede verla.
    select 'Fallos', 'biblioteca', null, b.caratula, b.cita, b.tribunal, b.fecha, b.url, b.resumen_oficial, null, null, null, null, null,
      case when public.es_de_otra_jurisdiccion(b.jurisdiccion, public.ambitos_ajenos(p_problema_id))
        then 'Es un fallo de ' || b.jurisdiccion || ': orienta, no obliga.' end
    from public.fallos_prueba b
    where p_tipo = 'fallo' and b.id = p_fuente_id and public.leo_los_fallos()
      and not exists (select 1 from public.fallos o where o.id = b.id)
  ) x
  where not public.fuera_de_los_analisis(p_tipo, p_fuente_id)
  -- Dos toques seguidos no la duplican: queda la última marca.
  on conflict (problema_id, clave) do update set decision = excluded.decision, posicion = excluded.posicion;
  if not found then
    raise exception 'Esa fuente no está en la Biblioteca.' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.leo_los_fallos(), public.es_de_otra_jurisdiccion(text, text[]), public.parecido_de_nombre(text, text)
  from public, anon;
grant execute on function public.leo_los_fallos() to authenticated, service_role;
revoke execute on function public.buscar_fallos_de_la_base(uuid, uuid, text, integer[], integer) from public, anon, authenticated;
grant execute on function public.buscar_fallos_de_la_base(uuid, uuid, text, integer[], integer),
  public.es_de_otra_jurisdiccion(text, text[]), public.parecido_de_nombre(text, text), public.ambitos_ajenos(uuid) to service_role;

-- Los de Tierra del Fuego que ya usaba el análisis también se leen y se buscan en la Biblioteca.
insert into public.fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, expediente, cita, url, enlace_propio,
  tema, pdf_sha256, controlado_el, jurisdiccion, texto_calidad)
select f.id, f.caratula, regexp_replace(f.caratula, '\s+s/.*$', ''),
  -- Con iniciales o de familia: no se busca por persona.
  not (f.caratula ~ '(^|\s)[A-ZÑ]\.\s*[A-ZÑ]\.' or f.caratula ~* 'aliment|cuidado personal|violencia|filiaci|adopci|régimen de comunicaci|divorcio|menor'),
  f.tribunal, f.fecha, 'Sentencia', f.expediente,
  f.tribunal || ', «' || f.caratula || '»' || coalesce(', expte. ' || f.expediente, '') || ', ' || to_char(f.fecha, 'DD/MM/YYYY')
    || coalesce(', Fallos: ' || f.coleccion, ''),
  f.url, true, regexp_replace(f.tema, '^\d+\.\s*', ''), f.pdf_sha256, f.controlado_el, 'Tierra del Fuego', f.texto_calidad
from public.fallos f where f.controlado_el is not null and f.tribunal ~ 'Tierra del Fuego'
on conflict (id) do nothing;
insert into public.fallos_prueba_paginas (fallo_id, pagina, texto)
select p.fallo_id, p.pagina, p.texto from public.fallo_paginas p join public.fallos_prueba f on f.id = p.fallo_id
on conflict do nothing;
insert into public.fallos_prueba_voces (fallo_id, voz_id, vinculo)
select v.fuente_id, v.voz_id, 'Sugerida' from public.fuente_voces v join public.fallos_prueba f on f.id = v.fuente_id
where v.fuente_tipo = 'fallo' and v.estado <> 'descartada'
on conflict do nothing;

select public.indexar_fallo_prueba(id) from public.fallos_prueba;
create index fallos_prueba_busqueda_corta_idx on public.fallos_prueba using gin (busqueda_corta);
create index fallos_prueba_busqueda_partes_idx on public.fallos_prueba using gin (busqueda_partes);
create index fallos_prueba_fecha_idx on public.fallos_prueba (fecha desc, id);
