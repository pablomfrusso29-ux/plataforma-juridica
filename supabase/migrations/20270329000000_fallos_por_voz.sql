-- Fallos que comparten voces con un reclamo, aunque usen otras palabras.
--
-- buscar_fallos_por_cuestion trae solo los fallos donde están escritas las
-- palabras buscadas; las voces ahí solo ordenan. Uno que habla de «concubina» y
-- «desalojo» no aparecía al buscar «conviviente» y «atribución de la vivienda».
-- Acá la voz abre la puerta: casi todas son sugeridas, no validadas, así que lo
-- que entra es para revisar y la IA decide si sirve. No crea voces ni cambia las
-- asociaciones.
--   * Las voces procesales no abren: están en fallos de cualquier materia.
--   * Pesa más compartir una voz rara que una que tienen miles.
--   * Uno cuyas voces son de otra materia baja, y uno que no tiene casi ninguna
--     de las palabras del reclamo no entra.

create or replace function public.buscar_fallos_por_voz(
  p_usuario uuid, p_problema_id uuid, voces integer[], palabras text, excluir text[] default null, por_grupo integer default 6)
returns table (
  fallo_id text, tribunal text, fecha date, caratula text, cita text, url text, pagina integer, texto text,
  texto_calidad text, puntaje real, jurisdiccion text, grupo text, con_paginas boolean, resumen text
)
language plpgsql
stable
set search_path = ''
as $$
declare
  ajenos text[];
  suyas integer[];
  materias text[];
begin
  if not exists (select 1 from public.fallos_prueba_lectores l where l.user_id = p_usuario) then return; end if;
  select array_agg(v.id), array_agg(distinct v.materia) into suyas, materias
  from public.voces v where v.id = any (voces) and v.activa and v.materia !~* '^procesal';
  if suyas is null then return; end if;
  ajenos := public.ambitos_ajenos(p_problema_id);

  return query
  with total as (select count(*)::numeric as n from public.fallos_prueba),
  pesos as materialized (
    select quote_literal(l)::tsquery as tq,
      ln(1 + t.n / (1 + (select count(*) from public.fallos_prueba f where f.busqueda_corta @@ quote_literal(l)::tsquery)))::real as peso
    from unnest(tsvector_to_array(to_tsvector('spanish', public.f_unaccent(coalesce(palabras, ''))))) l cross join total t
  ),
  suma as (select greatest(sum(p.peso), 0.001) as peso from pesos p),
  de_voz as materialized (
    select s.id as voz_id, ln(1 + t.n / (1 + (select count(*) from public.fallos_prueba_voces x where x.voz_id = s.id)))::real as peso
    from unnest(suyas) s(id) cross join total t
  ),
  con_voz as materialized (
    select x.fallo_id as id, (sum(d.peso) / (select sum(y.peso) from de_voz y))::real as comparte,
      -- La que marcó el tribunal vale más que la sugerida por el texto.
      bool_or(x.vinculo = 'Exacta') as exacta
    from de_voz d join public.fallos_prueba_voces x on x.voz_id = d.voz_id
    where not (x.fallo_id = any (coalesce(excluir, '{}')))
    group by x.fallo_id
  ),
  primeros as materialized (
    select c.id, z.grupo, f.fecha, (c.comparte + case when c.exacta then 0.2 else 0 end + 0.6 * m.parte + w.parecido
      + case when f.tribunal ~ '^(Suprema Corte|Superior Tribunal|Tribunal Superior|Corte Suprema)' then 0.1 else 0 end)::real as nota
    from con_voz c join public.fallos_prueba f on f.id = c.id
    cross join lateral (select case when f.jurisdiccion = 'Nación' then 'nacion'
      when public.es_de_otra_jurisdiccion(f.jurisdiccion, ajenos) then 'otra' else 'local' end as grupo) z
    cross join lateral (select avg((v.materia = any (materias))::integer)::real as parte
      from public.fallos_prueba_voces x join public.voces v on v.id = x.voz_id and v.materia !~* '^procesal' where x.fallo_id = c.id) m
    cross join lateral (select (coalesce(sum(p.peso), 0) / (select s.peso from suma s))::real as parecido from pesos p where f.busqueda @@ p.tq) w
    where w.parecido >= 0.25
  ),
  puestos as materialized (
    select p.*, row_number() over (partition by p.grupo order by p.nota desc, p.fecha desc, p.id) as puesto from primeros p
  ),
  -- La página que más trata el reclamo.
  mejores as (
    select o.id, o.grupo, o.nota, g.pagina, g.texto,
      row_number() over (partition by o.id order by i.cuanto desc, g.pagina) as cual
    from puestos o
    join public.fallos_prueba_paginas g on g.fallo_id = o.id
    cross join lateral (select to_tsvector('spanish', public.f_unaccent(g.texto)) as b offset 0) t
    cross join lateral (select coalesce(sum(p.peso), 0) as cuanto from pesos p where t.b @@ p.tq) i
    where o.puesto <= greatest(1, least(coalesce(por_grupo, 6), 20))
  )
  select f.id, f.tribunal, f.fecha, f.caratula, f.cita, f.url, m.pagina, m.texto, f.texto_calidad, m.nota,
    f.jurisdiccion, m.grupo, f.con_paginas, coalesce(f.resumen_oficial, f.resultado_oficial)
  from mejores m join public.fallos_prueba f on f.id = m.id
  where m.cual = 1
  order by m.nota desc, f.fecha desc, f.id;
end $$;

revoke execute on function public.buscar_fallos_por_voz(uuid, uuid, integer[], text, text[], integer) from public, anon, authenticated;
grant execute on function public.buscar_fallos_por_voz(uuid, uuid, integer[], text, text[], integer) to service_role;
