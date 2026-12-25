-- «Buscar por voces»: traer normas, dictámenes y fallos por las voces del caso,
-- sin IA. La IA entra solo si el abogado pide «Analizar con IA», y lee lo que
-- él eligió.

-- ---------------------------------------------------------------------------
-- 1. Vínculos del tesauro anterior que siguen valiendo en el vigente
-- ---------------------------------------------------------------------------

-- El tesauro propio retiró las voces 1 a 515, y con ellas quedaron sin efecto
-- los vínculos de dictámenes y artículos. Se copian a la voz vigente que tiene
-- el mismo nombre o un sinónimo igual, revisados de a uno: quedan afuera las
-- coincidencias que cambian de tema (el concurso de empleo público no es el
-- concurso preventivo; el «cargo» patrimonial no es el cargo de un escrito) y
-- «Competencia», que en el vigente está repartida en dos voces. Los vínculos
-- anteriores no se tocan. La validación se conserva solo con el mismo nombre.
insert into public.fuente_voces (fuente_tipo, fuente_id, voz_id, origen, estado, puntaje, validado_por, validado_el)
select distinct on (fv.fuente_tipo, fv.fuente_id, p.nuevo)
  fv.fuente_tipo, fv.fuente_id, p.nuevo, fv.origen,
  case when fv.estado = 'validada' and a.nombre = b.nombre then 'validada' else 'sugerida' end,
  fv.puntaje,
  case when fv.estado = 'validada' and a.nombre = b.nombre then fv.validado_por end,
  case when fv.estado = 'validada' and a.nombre = b.nombre then fv.validado_el end
from (values
  (29,1055),(43,1307),(49,1084),(51,1092),(59,1166),(68,1158),(71,1062),(72,1419),(77,1418),(87,1421),
  (94,1418),(126,1422),(143,1076),(145,1126),(164,1364),(198,1101),(199,1047),(203,1045),(208,1224),
  (216,1424),(221,1245),(232,1248),(235,1249),(245,1238),(254,1222),(256,1244),(268,1431),(269,1431),
  (273,1383),(277,1416),(280,1455),(282,1007),(302,1421),(358,1030),(361,1410),(362,1411),(363,1403),
  (381,1405),(382,1332),(392,1438),(393,1365),(394,1025),(397,1415),(409,1348),(414,1362),(417,1414),
  (418,1444),(420,1402),(421,1452),(422,1359),(423,1355),(425,1143),(426,1316),(433,1353),(435,1359),
  (438,1408),(442,1436),(444,1352),(445,1357),(449,1404),(453,1406),(454,1360),(458,1300),(473,1107),
  (477,1029),(481,1117),(482,1118),(486,1288),(487,1130),(489,1115),(490,1433),(494,1048),(500,1257),
  (505,1262)
) as p (viejo, nuevo)
join public.voces a on a.id = p.viejo and not a.activa
join public.voces b on b.id = p.nuevo and b.activa
join public.fuente_voces fv on fv.voz_id = p.viejo and fv.estado <> 'descartada'
order by fv.fuente_tipo, fv.fuente_id, p.nuevo, (fv.estado = 'validada' and a.nombre = b.nombre) desc, fv.id
on conflict (fuente_tipo, fuente_id, voz_id) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Voces que se miran casi siempre en una materia
-- ---------------------------------------------------------------------------

alter table public.guias_materia
  add column if not exists voces_fijas integer[] not null default '{}',
  -- De las fijas, las que ya vienen tildadas.
  add column if not exists voces_tildadas integer[] not null default '{}';

-- Debido proceso, motivación, plazos, reconsideración y cautelares contra el Estado.
update public.guias_materia
set voces_fijas = '{1408,1402,1409,1410,1441}', voces_tildadas = '{1408,1402,1409}'
where materia = 'administrativo';

-- Las fuentes que el abogado sumó desde «Buscar por voces».
alter table public.problema_fuentes add column if not exists por_voces boolean not null default false;

-- El abogado definió el problema a mano, sin el análisis con IA.
alter table public.problemas add column if not exists sin_ia boolean not null default false;

-- ---------------------------------------------------------------------------
-- 3. Funciones
-- ---------------------------------------------------------------------------

-- Las que usa la app controlan primero que el problema sea del estudio de quien
-- las llama: algunas leen tablas del servidor (las fichas de fallos).

-- Material del Tribunal de Cuentas o con enlace interno: está en la Biblioteca,
-- pero queda fuera de los análisis.
create or replace function public.fuera_de_los_analisis(p_tipo text, p_fuente_id text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(bool_or(x.interno or x.url ~* '^https?://([^/?#:]+\.)?tcptdf((-my)?\.sharepoint\.com|\.gob\.ar)([/?#:]|$)'), false)
  from (
    select r.enlace_interno as interno, public.primer_enlace(r.url) as url from public.biblioteca_referencias r
    where p_tipo = 'referencia' and r.id::text = p_fuente_id
    union all
    select false, public.primer_enlace(n.url) from public.biblioteca_normas n where p_tipo = 'norma' and n.id = p_fuente_id
    union all
    select false, coalesce(a.url, public.primer_enlace(n.url))
    from public.biblioteca_articulos a join public.biblioteca_normas n on n.id = a.norma_id
    where p_tipo = 'articulo' and a.id = p_fuente_id
  ) x;
$$;

-- La guía de la materia de un problema, si hay.
create or replace function public.guia_del_problema(p_problema_id uuid)
returns setof public.guias_materia
language sql
stable
security invoker
set search_path = ''
as $$
  select g.*
  from public.problemas p
  join public.guias_materia g on g.estado = 'vigente'
    and exists (
      select 1 from unnest(g.alias) x
      where position(lower(public.f_unaccent(x)) in lower(public.f_unaccent(coalesce(p.materia, '')))) > 0
    )
  where p.id = p_problema_id;
$$;

-- Propone voces comparando el texto del problema con el nombre y los sinónimos
-- de cada voz de su materia. Las palabras de uso corriente no alcanzan solas.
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
  ramas text[];
begin
  if not public.es_mi_problema(p_problema_id) then
    raise exception 'El problema no existe o no es tuyo.' using errcode = '42501';
  end if;
  select lower(public.f_unaccent(concat_ws(' ', p.titulo, p.hechos, p.pretension))),
         lower(public.f_unaccent(coalesce(p.materia, '')))
    into texto, mat
    from public.problemas p where p.id = p_problema_id;

  select coalesce(array_agg(r.rama), '{}') into ramas
  from (values
    ('administrativ|licitaci|contratacion publica|empleo publico', 'Administrativo'),
    ('administrativ|licitaci|contratacion publica|empleo publico', 'Contencioso administrativo'),
    ('administrativ|constitucional|amparo', 'Constitucional y amparo'),
    ('consum', 'Consumo'),
    ('administrativ', 'Consumo'),
    ('laboral|trabajo', 'Derecho del trabajo'),
    ('previsional|seguridad social|jubila', 'Seguridad social'),
    ('civil|contrat|locaci|obligaci', 'Contratos'),
    ('civil|comercial|obligaci', 'Obligaciones'),
    ('civil|dano|responsab', 'Responsabilidad civil y daños'),
    ('civil|persona', 'Parte general civil'),
    ('reales|propiedad horizontal|inmobiliari', 'Derechos reales'),
    ('comercial|societari|sociedad|concurs|quiebra', 'Comercial, sociedades y concursos'),
    ('familia|divorcio|aliment', 'Familia'),
    ('sucesi|sucesori', 'Sucesiones'),
    ('tributari|impuesto|fiscal', 'Tributario'),
    ('penal', 'Penal y procesal penal'),
    ('procesal', 'Procesal civil')
  ) as r (patron, rama)
  where mat ~ r.patron;

  return query
  with terminos as (
    select v.id, v.nombre as voz, x as termino, lower(public.f_unaccent(x)) as plano
    from public.voces v, unnest(array[v.nombre] || v.sinonimos) x
    where v.activa and v.padre_id is not null
      -- Sin una materia reconocida se compara con todo el tesauro.
      and (cardinality(ramas) = 0 or v.materia = any (ramas))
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

-- Todo lo vinculado a las voces elegidas, de más a menos voces en común. Suma
-- los artículos de la guía de la materia: primero los que nombran una voz en su
-- texto y al final el resto, con «coincidencias» en 0.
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

-- Guarda lo que decidió el abogado sobre una fuente: a favor, en contra,
-- descartada o nada (null). Los datos de la fuente los pone la base.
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
  ) x
  where not public.fuera_de_los_analisis(p_tipo, p_fuente_id)
  -- Dos toques seguidos no la duplican: queda la última marca.
  on conflict (problema_id, clave) do update set decision = excluded.decision, posicion = excluded.posicion;
  if not found then
    raise exception 'Esa fuente no está en la Biblioteca.' using errcode = 'P0002';
  end if;
end;
$$;

-- Guarda las voces del caso tal como quedaron tildadas.
create or replace function public.guardar_voces_del_problema(p_problema_id uuid, p_voces integer[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.es_mi_problema(p_problema_id) then
    raise exception 'El problema no existe o no es tuyo.' using errcode = '42501';
  end if;
  delete from public.problema_voces where problema_id = p_problema_id and voz_id <> all (p_voces);
  insert into public.problema_voces (problema_id, voz_id, origen)
  select p_problema_id, v.id, 'manual' from public.voces v where v.activa and v.id = any (p_voces)
  on conflict (problema_id, voz_id) do nothing;
end;
$$;

-- Define un problema a mano, para trabajar la consulta sin IA.
create or replace function public.crear_problema_sin_ia(
  p_consulta_id uuid, p_titulo text, p_materia text, p_hechos text, p_pretension text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.es_mi_consulta(p_consulta_id) then
    raise exception 'La consulta no existe o no es tuya.' using errcode = '42501';
  end if;
  if coalesce(btrim(p_titulo), '') = '' or coalesce(btrim(p_materia), '') = '' then
    raise exception 'Faltan el título o la materia.' using errcode = '22023';
  end if;
  insert into public.problemas (user_id, consulta_id, orden, titulo, materia, hechos, pretension, sin_ia)
  values (
    auth.uid(), p_consulta_id,
    coalesce((select max(p.orden) from public.problemas p where p.consulta_id = p_consulta_id), 0) + 1,
    left(btrim(p_titulo), 300), left(btrim(p_materia), 100), nullif(btrim(p_hechos), ''), nullif(btrim(p_pretension), ''), true
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- «Reanalizar la consulta» tampoco borra un problema definido a mano ni uno
-- con fuentes elegidas por voces.
create or replace function public.problemas_con_trabajo(p_consulta_id uuid)
returns setof uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id
  from public.problemas p
  where p.consulta_id = p_consulta_id
    and (
      p.estado <> 'propuesto'
      or p.sin_ia
      or p.preguntas_averiguadas <> '{}'
      or exists (select 1 from public.problema_argumentos a where a.problema_id = p.id)
      or exists (select 1 from public.problema_fuentes f where f.problema_id = p.id and (f.cotejada_el is not null or f.por_voces))
      or exists (select 1 from public.problema_respuestas r where r.problema_id = p.id)
      or exists (select 1 from public.problema_cargas c where c.problema_id = p.id and c.estado <> 'revisada')
    );
$$;

revoke execute on function public.crear_problema_sin_ia(uuid, text, text, text, text) from public, anon;
grant execute on function public.crear_problema_sin_ia(uuid, text, text, text, text) to authenticated;
revoke execute on function public.fuera_de_los_analisis(text, text) from public, anon;
revoke execute on function public.guia_del_problema(uuid) from public, anon;
revoke execute on function public.voces_del_problema(uuid) from public, anon;
revoke execute on function public.fuentes_por_voces(uuid, integer[]) from public, anon;
revoke execute on function public.marcar_fuente_por_voces(uuid, text, text, text) from public, anon;
revoke execute on function public.guardar_voces_del_problema(uuid, integer[]) from public, anon;
grant execute on function public.fuera_de_los_analisis(text, text) to authenticated, service_role;
grant execute on function public.guia_del_problema(uuid) to authenticated, service_role;
grant execute on function public.voces_del_problema(uuid) to authenticated;
grant execute on function public.fuentes_por_voces(uuid, integer[]) to authenticated;
grant execute on function public.marcar_fuente_por_voces(uuid, text, text, text) to authenticated;
grant execute on function public.guardar_voces_del_problema(uuid, integer[]) to authenticated;
