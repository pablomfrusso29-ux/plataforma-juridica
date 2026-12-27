-- La prueba de fallos suma los de despido de Mendoza y Buenos Aires (pedido de
-- Pablo del 27/12/2026): de 44 a cerca de mil. Para que entren en el plan
-- gratis, el índice queda uno por fallo y no uno por página, y los nombres se
-- indexan por cómo suenan solo si van con mayúscula.

alter table public.fallos_prueba
  alter column numero drop not null,
  add column jurisdiccion text not null default 'Córdoba' check (jurisdiccion in ('Córdoba', 'Mendoza', 'Buenos Aires')),
  -- false: la fuente no numera páginas; el texto va dividido en partes.
  add column con_paginas boolean not null default true;
alter table public.fallos_prueba alter column jurisdiccion drop default;

drop index public.fallos_prueba_busqueda_idx, public.fallos_prueba_busqueda_nombres_idx;
drop function public.buscar_fallos_prueba(text, integer, integer);
alter table public.fallos_prueba_paginas drop column busqueda, drop column busqueda_nombres;

/** Las palabras que empiezan con mayúscula: ahí están los nombres de personas, empresas y fallos. */
create function public.con_mayuscula(t text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select string_agg(distinct m[1], ' ') from regexp_matches(coalesce(t, ''), '\m([A-ZÁÉÍÓÚÜÑ][[:alpha:]]{2,})', 'g') m
$$;

create or replace function public.indexar_fallo_prueba(p_id text)
returns void
language sql
set search_path = ''
as $$
  update public.fallos_prueba f set
    -- Los que no se buscan por persona tampoco se encuentran por el apellido en el texto.
    busqueda = ts_delete(
      setweight(to_tsvector('spanish', public.f_unaccent(concat_ws(' ', f.tema, f.voces_oficiales))), 'A')
        || setweight(to_tsvector('spanish', public.f_unaccent(concat_ws(' ', f.resultado, f.resumen_oficial))), 'B')
        || to_tsvector('spanish', public.f_unaccent(t.texto)),
      case when f.por_nombre then '{}' else tsvector_to_array(to_tsvector('spanish', public.f_unaccent(f.partes))) end),
    busqueda_nombres = strip(to_tsvector('simple', public.clave_de_nombre(public.con_mayuscula(t.texto))))
  from (select string_agg(texto, ' ' order by pagina) as texto from public.fallos_prueba_paginas where fallo_id = p_id) t
  where f.id = p_id
$$;

/**
 * Busca por nombre (carátula o nombre conocido) aunque esté mal escrito, y por
 * palabras en el texto. Cada fallo sale una sola vez, primero los que coinciden
 * por nombre. Sin texto, lista los más nuevos. «total» cuenta todos los que
 * coinciden, aunque se devuelvan menos. El extracto marca lo encontrado con ⟦ ⟧.
 */
create function public.buscar_fallos_prueba(q text default null, voz integer default null, limite integer default 60, lugar text default null)
returns table (
  id text, caratula text, tribunal text, fecha date, tipo text, numero integer, tema text, voces_oficiales text,
  por text, pagina integer, extracto text, jurisdiccion text, con_paginas boolean, total bigint
)
language plpgsql
stable
set search_path = ''
as $$
declare
  texto_q text := nullif(btrim(q), '');
  -- Palabras que no distinguen un fallo de otro.
  vacias constant text[] := string_to_array(public.clave_de_nombre(
    'fallo fallos caso causa autos caratula sentencia corte csjn tsj suprema tribunal contra del los las por con otro otra otros otras '
    || 'despido despidos ordinario juicio sociedad anonima srl sas recurso extraordinario provincial'), ' ');
  palabras_q text[];
  iniciales text;
  consulta tsquery;
  sueltas tsquery;
  por_clave tsquery;
begin
  if texto_q is null then
    return query
    select f.id, f.caratula, f.tribunal, f.fecha, f.tipo, f.numero, f.tema, f.voces_oficiales, 'todos'::text, null::integer, null::text,
      f.jurisdiccion, f.con_paginas, count(*) over ()
    from public.fallos_prueba f
    where (voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = f.id and v.voz_id = voz))
      and (lugar is null or f.jurisdiccion = lugar)
    order by f.fecha desc, f.id
    limit least(coalesce(limite, 60), 200);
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
  end if;

  return query
  with base as (
    select f.* from public.fallos_prueba f
    where (voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = f.id and v.voz_id = voz))
      and (lugar is null or f.jurisdiccion = lugar)
  ),
  parecidos as (
    -- Todas las palabras buscadas tienen que parecerse a alguna del nombre.
    select b.id, min(mejor.nota) as nota
    from base b
    cross join unnest(palabras_q) w
    cross join lateral (
      select max(case
        when n = w then 1.0
        when length(w) >= 4 and starts_with(n, w) then 0.9
        when length(w) >= 8 and extensions.levenshtein_less_equal(n, w, 2) <= 2 then 0.6
        when length(w) between 5 and 7 and extensions.levenshtein_less_equal(n, w, 1) <= 1 then 0.7
        end) as nota
      from unnest(string_to_array(b.clave_nombre || ' ' || public.clave_de_nombre(array_to_string(b.nombres, ' ')), ' ')) n
    ) mejor
    where b.por_nombre
    group by b.id
    having bool_and(mejor.nota is not null)
    union
    select b.id, 1.0
    from base b, regexp_split_to_table(b.partes, '\s+(?:[cC]/|contra\M)\s*') parte
    where b.por_nombre and iniciales is not null
      and starts_with(lower(regexp_replace(public.f_unaccent(parte), '[^A-Za-z]', '', 'g')), iniciales)
      and parte ~ '^\s*[[:alpha:]]\.'
  ),
  -- Si alguno coincide de verdad, los que apenas se parecen sobran.
  con_nombre as (
    select x.id, x.nota from parecidos x
    where x.nota >= 0.9 or not exists (select 1 from parecidos y where y.nota >= 0.9)
  ),
  con_texto as (
    select b.id, coalesce(b.busqueda @@ consulta, false) as directa,
      case when b.busqueda @@ consulta then ts_rank(b.busqueda, consulta) else 0 end as nota
    from base b
    where b.busqueda @@ consulta or (b.por_nombre and b.busqueda_nombres @@ por_clave)
  ),
  elegidos as (
    select coalesce(n.id, t.id) as id, n.nota as nota_nombre, t.directa, coalesce(t.nota, 0) as nota_texto,
      count(*) over () as total
    from con_nombre n full join con_texto t on t.id = n.id
    order by n.nota desc nulls last, t.directa desc nulls last, t.nota desc nulls last
    limit least(coalesce(limite, 60), 200)
  )
  select b.id, b.caratula, b.tribunal, b.fecha, b.tipo, b.numero, b.tema, b.voces_oficiales,
    case when e.nota_nombre is not null then 'nombre' else 'texto' end,
    p.pagina, p.extracto, b.jurisdiccion, b.con_paginas, e.total
  from elegidos e
  join base b on b.id = e.id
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

/** Las voces que tienen fallos en la prueba, de la más usada a la menos. */
create function public.voces_fallos_prueba()
returns table (id integer, codigo text, nombre text, cantidad bigint)
language sql
stable
set search_path = ''
as $$
  select v.id, v.codigo, v.nombre, count(*) from public.fallos_prueba_voces f join public.voces v on v.id = f.voz_id
  group by v.id, v.codigo, v.nombre order by count(*) desc, v.nombre
$$;

revoke execute on function public.buscar_fallos_prueba(text, integer, integer, text), public.con_mayuscula(text),
  public.voces_fallos_prueba() from public, anon;
grant execute on function public.buscar_fallos_prueba(text, integer, integer, text), public.con_mayuscula(text),
  public.voces_fallos_prueba() to authenticated, service_role;

select public.indexar_fallo_prueba(id) from public.fallos_prueba;
create index fallos_prueba_busqueda_idx on public.fallos_prueba using gin (busqueda);
create index fallos_prueba_busqueda_nombres_idx on public.fallos_prueba using gin (busqueda_nombres);
