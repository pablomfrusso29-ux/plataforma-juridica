-- La doctrina de la Corte por tema pasa a verla cualquier usuario con cuenta
-- (decisión de Pablo del 29/12/2026). Los fallos con texto completo siguen
-- solo para las cuentas de fallos_prueba_lectores.

alter policy "solo lectores" on public.doctrina_temas using (true);
alter policy "solo lectores" on public.doctrina_temas rename to "doctrina: ver";
alter policy "solo lectores" on public.doctrina_criterios using (true);
alter policy "solo lectores" on public.doctrina_criterios rename to "doctrina: ver";
alter policy "solo lectores" on public.doctrina_citas using (true);
alter policy "solo lectores" on public.doctrina_citas rename to "doctrina: ver";

/** Los criterios de un tema y sus subtemas, con sus citas. Lo buscado sale marcado con ⟦ ⟧. */
create or replace function public.buscar_doctrina(q text default null, p_tema text default null, p_origen text default null, limite integer default 30)
returns table (
  id integer, tema text, pagina integer, texto text, origen text, firmantes text, remite_dictamen boolean,
  tambien_en text[], citas jsonb
)
language sql
stable
set search_path = ''
as $$
  with elegidos as (
    select d.id, d.nota from public.doctrina_que_coincide(q, p_origen) d
    where p_tema is null or d.tema = p_tema or starts_with(d.tema, p_tema || '.')
    order by d.nota desc, d.id
    limit least(coalesce(limite, 30), 1000)
  ),
  sueltas as (
    select string_agg(quote_literal(l), ' | ')::tsquery as palabras
    from unnest(tsvector_to_array(to_tsvector('spanish', public.f_unaccent(q)))) l
  )
  select c.id, c.tema, c.pagina,
    case when marca.palabras is null then c.texto
      else ts_headline('simple', c.texto, marca.palabras, 'StartSel=⟦, StopSel=⟧, HighlightAll=true') end,
    c.origen, c.firmantes, c.remite_dictamen, c.tambien_en,
    (select coalesce(jsonb_agg(jsonb_build_object('cita', x.cita, 'aclaracion', x.aclaracion, 'url', x.url, 'fallo_id', f.id)
        order by x.orden), '[]')
      -- El fallo de la app solo sale si quien busca puede verlo; si no, queda el enlace a la Corte.
      from public.doctrina_citas x left join public.fallos_prueba f on f.id = x.fallo_id where x.criterio_id = c.id)
  from elegidos e
  join public.doctrina_criterios c on c.id = e.id
  cross join sueltas s
  cross join lateral (
    -- Se marcan las palabras tal como están escritas. Al buscar por cita no hay nada que marcar.
    select string_agg(distinct quote_literal(lower(m[1])), ' | ')::tsquery as palabras
    from regexp_matches(c.texto, '([[:alpha:]]{3,})', 'g') m
    where e.nota > 0 and to_tsvector('spanish', public.f_unaccent(m[1])) @@ s.palabras
  ) marca
  order by e.nota desc, c.id
$$;
