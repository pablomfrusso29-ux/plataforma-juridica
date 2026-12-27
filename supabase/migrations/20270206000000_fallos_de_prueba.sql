-- Prueba de fallos con texto completo y búsqueda por nombre (pedido de Pablo
-- del 27/12/2026). Empieza con un solo tema, «Despido».
--
-- Va aparte de la tabla «fallos», que alimenta el tablero de análisis: así la
-- prueba no cambia lo que ven o citan los demás. Cada fallo lo ven solo las
-- cuentas anotadas en fallos_prueba_lectores. Todo lo carga el servidor.
-- Para deshacerla alcanza con borrar las cuatro tablas y sus funciones.

create extension if not exists fuzzystrmatch with schema extensions;

/**
 * Cómo suena un nombre, para que los errores comunes al escribirlo no importen:
 * «vizotti», «Vizzotti» y «Vizzoti» dan «bisoti». Deja las palabras separadas
 * por un espacio.
 */
create function public.clave_de_nombre(t text)
returns text
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  s text := lower(public.f_unaccent(coalesce(t, '')));
  c text[];
begin
  -- Las siglas con puntos van juntas: «S.R.L.» es «srl».
  s := regexp_replace(s, '\m([a-z])\.(?=[a-z]\M)', '\1', 'g');
  s := regexp_replace(s, '[^a-z0-9]+', ' ', 'g');
  foreach c slice 1 in array array[
    ['qu(?=[ei])', 'k'], ['ch', '1'], ['c(?=[eiy])', 's'], ['[cq]', 'k'], ['ph', 'f'],
    ['g(?=[eiy])', 'j'], ['z', 's'], ['[vw]', 'b'], ['h', ''], ['ll', 'y'], ['y', 'i'],
    ['([a-z])\1+', '\1']
  ] loop
    s := regexp_replace(s, c[1], c[2], 'g');
  end loop;
  return btrim(s);
end $$;

create table public.fallos_prueba_lectores (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.fallos_prueba_lectores enable row level security;
create policy "ver si soy lector" on public.fallos_prueba_lectores
  for select to authenticated using (user_id = (select auth.uid()));

create table public.fallos_prueba (
  id text primary key check (id ~ '^[a-z]+-[a-z0-9]+$'),
  -- Tal como la publicó el tribunal: no se cambia ni se pasa a iniciales a mano.
  caratula text not null,
  -- Solo las partes, sin el tipo de juicio.
  partes text not null,
  -- Cómo se lo conoce, si no sale de la carátula.
  nombres text[] not null default '{}',
  -- En familia, menores, violencia y penal va en false: no se buscan por persona.
  por_nombre boolean not null,
  tribunal text not null,
  fecha date not null,
  tipo text not null,
  numero integer not null,
  expediente text,
  cita text not null,
  url text not null check (url ~ '^https://'),
  -- false: el sitio oficial no da un enlace por fallo y la url lleva al buscador.
  enlace_propio boolean not null,
  voces_oficiales text,
  resumen_oficial text,
  -- De qué trata y qué resolvió, leído por la app y sin validar.
  tema text,
  resultado text,
  pdf_sha256 text not null check (pdf_sha256 ~ '^[0-9a-f]{64}$'),
  -- El control contra la fuente. Los dudosos no se cargan.
  controlado_el timestamptz not null,
  clave_nombre text generated always as (public.clave_de_nombre(partes)) stored,
  busqueda tsvector,
  busqueda_nombres tsvector
);

create table public.fallos_prueba_paginas (
  fallo_id text not null references public.fallos_prueba (id) on delete cascade,
  pagina integer not null check (pagina > 0),
  texto text not null,
  busqueda tsvector generated always as (to_tsvector('spanish'::regconfig, public.f_unaccent(texto))) stored,
  busqueda_nombres tsvector generated always as (to_tsvector('simple'::regconfig, public.clave_de_nombre(texto))) stored,
  primary key (fallo_id, pagina)
);

create table public.fallos_prueba_voces (
  fallo_id text not null references public.fallos_prueba (id) on delete cascade,
  voz_id integer not null references public.voces (id),
  -- Todas son propuestas sin validar.
  vinculo text not null check (vinculo in ('Exacta', 'Sugerida', 'Por el detalle')),
  primary key (fallo_id, voz_id)
);
create index fallos_prueba_voces_voz_idx on public.fallos_prueba_voces (voz_id);
create index fallos_prueba_busqueda_idx on public.fallos_prueba using gin (busqueda);
create index fallos_prueba_busqueda_nombres_idx on public.fallos_prueba using gin (busqueda_nombres);

alter table public.fallos_prueba enable row level security;
alter table public.fallos_prueba_paginas enable row level security;
alter table public.fallos_prueba_voces enable row level security;
create policy "solo lectores" on public.fallos_prueba
  for select to authenticated using (exists (select 1 from public.fallos_prueba_lectores));
create policy "solo lectores" on public.fallos_prueba_paginas
  for select to authenticated using (exists (select 1 from public.fallos_prueba_lectores));
create policy "solo lectores" on public.fallos_prueba_voces
  for select to authenticated using (exists (select 1 from public.fallos_prueba_lectores));

revoke all on public.fallos_prueba, public.fallos_prueba_paginas, public.fallos_prueba_voces, public.fallos_prueba_lectores
  from anon, authenticated;
grant select on public.fallos_prueba, public.fallos_prueba_paginas, public.fallos_prueba_voces, public.fallos_prueba_lectores
  to authenticated;
grant all on public.fallos_prueba, public.fallos_prueba_paginas, public.fallos_prueba_voces, public.fallos_prueba_lectores
  to service_role;

/** Arma los índices de texto de un fallo. Se llama al terminar de cargar sus páginas. */
create function public.indexar_fallo_prueba(p_id text)
returns void
language sql
set search_path = ''
as $$
  update public.fallos_prueba f set
    busqueda = setweight(to_tsvector('spanish', public.f_unaccent(concat_ws(' ', f.tema, f.voces_oficiales))), 'A')
      || setweight(to_tsvector('spanish', public.f_unaccent(concat_ws(' ', f.resultado, f.resumen_oficial))), 'B')
      || to_tsvector('spanish', public.f_unaccent(t.texto)),
    busqueda_nombres = to_tsvector('simple', public.clave_de_nombre(t.texto))
  from (select string_agg(texto, ' ' order by pagina) as texto from public.fallos_prueba_paginas where fallo_id = p_id) t
  where f.id = p_id
$$;

/**
 * Busca por nombre (carátula o nombre conocido) aunque esté mal escrito, y por
 * palabras en el texto. Cada fallo sale una sola vez, primero los que coinciden
 * por nombre. Sin texto, lista todos. El extracto marca lo encontrado con ⟦ ⟧.
 */
create function public.buscar_fallos_prueba(q text default null, voz integer default null, limite integer default 60)
returns table (
  id text, caratula text, tribunal text, fecha date, tipo text, numero integer, tema text, voces_oficiales text,
  por text, pagina integer, extracto text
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
    || 'despido despidos ordinario juicio sociedad anonima srl sas'), ' ');
  palabras_q text[];
  iniciales text;
  consulta tsquery;
  sueltas tsquery;
  por_clave tsquery;
begin
  if texto_q is null then
    return query
    select f.id, f.caratula, f.tribunal, f.fecha, f.tipo, f.numero, f.tema, f.voces_oficiales, 'todos'::text, null::integer, null::text
    from public.fallos_prueba f
    where voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = f.id and v.voz_id = voz)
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
    where voz is null or exists (select 1 from public.fallos_prueba_voces v where v.fallo_id = f.id and v.voz_id = voz)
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
    from base b, regexp_split_to_table(b.partes, '\s+[cC]/\s*') parte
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
    select coalesce(n.id, t.id) as id, n.nota as nota_nombre, t.directa, coalesce(t.nota, 0) as nota_texto
    from con_nombre n full join con_texto t on t.id = n.id
    order by n.nota desc nulls last, t.directa desc nulls last, t.nota desc nulls last
    limit least(coalesce(limite, 60), 200)
  )
  select b.id, b.caratula, b.tribunal, b.fecha, b.tipo, b.numero, b.tema, b.voces_oficiales,
    case when e.nota_nombre is not null then 'nombre' else 'texto' end,
    p.pagina, p.extracto
  from elegidos e
  join base b on b.id = e.id
  left join lateral (
    select g.pagina, ts_headline('simple', g.texto, marca.palabras,
      'StartSel=⟦, StopSel=⟧, MaxWords=38, MinWords=22, MaxFragments=1') as extracto
    from (
      -- La página donde más aparece lo buscado.
      select x.pagina, x.texto from public.fallos_prueba_paginas x
      where x.fallo_id = e.id
        and case when e.directa then x.busqueda @@ sueltas else x.busqueda_nombres @@ por_clave end
      order by case when e.directa then ts_rank(x.busqueda, sueltas) end desc, x.pagina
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

revoke execute on function public.indexar_fallo_prueba(text) from public, anon, authenticated;
revoke execute on function public.buscar_fallos_prueba(text, integer, integer) from public, anon;
revoke execute on function public.clave_de_nombre(text) from public, anon;
grant execute on function public.buscar_fallos_prueba(text, integer, integer), public.clave_de_nombre(text) to authenticated, service_role;
grant execute on function public.indexar_fallo_prueba(text) to service_role;
