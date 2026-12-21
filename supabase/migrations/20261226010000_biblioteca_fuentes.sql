-- Biblioteca: vista única de fuentes y búsqueda.
--
-- biblioteca_fuentes junta normas, artículos, reglamentación, referencias y el
-- Código Civil y Comercial comentado en una sola lista, cada fila con su
-- clase: Normativa, Precedentes (resoluciones plenarias y dictámenes), Fallos
-- (jurisprudencia) o Doctrina (CCyC comentado y obras). Las referencias con
-- resumen pendiente de revisión (requiere_revision) no entran. Las que no
-- tienen enlace público entran sin url y con enlace_publico = false.
--
-- buscar_biblioteca(q, clases, voces, limite) busca en español sin tildes,
-- tolera errores de tipeo (trigramas), suma los sinónimos de las voces que
-- coinciden con q y prioriza las fuentes con esas voces (fuente_voces).
-- Es security invoker: respeta los permisos de quien la llama.

create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- unaccent no es immutable; esta versión con el diccionario fijo sí, y se
-- puede usar en columnas generadas e índices.
create or replace function public.f_unaccent(t text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, t);
$$;

grant execute on function public.f_unaccent(text) to authenticated, service_role;

-- Texto para buscar, guardado en cada tabla grande (con índice).
alter table public.biblioteca_referencias
  add column if not exists busqueda tsvector generated always as (
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(titulo, ''))), 'A') ||
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(texto, ''))), 'B')
  ) stored;
create index if not exists biblioteca_referencias_busqueda_idx on public.biblioteca_referencias using gin (busqueda);

alter table public.biblioteca_articulos
  add column if not exists busqueda tsvector generated always as (
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(epigrafe, ''))), 'A') ||
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(texto_vigente, ''))), 'B')
  ) stored;
create index if not exists biblioteca_articulos_busqueda_idx on public.biblioteca_articulos using gin (busqueda);

alter table public.ccyc_articulos
  add column if not exists busqueda tsvector generated always as (
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(epigrafe, ''))), 'A') ||
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(texto, ''))), 'B')
  ) stored;
create index if not exists ccyc_articulos_busqueda_idx on public.ccyc_articulos using gin (busqueda);

-- Clase de cada categoría de referencia (la misma regla que src/lib/biblioteca.ts).
create or replace function public.clase_de_categoria(categoria text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when lower(categoria) like 'jurisprudencia%' then 'Fallos'
    when lower(categoria) like '%plenari%' then 'Precedentes'
    when lower(categoria) like 'doctrina%' then 'Doctrina'
    when lower(categoria) like 'dictamen%' or lower(categoria) like 'dictámenes%'
      or lower(categoria) like 'fiscalía%' or lower(categoria) like 'procuración%'
      or lower(categoria) like 'oficina nacional de contrataciones%' then 'Precedentes'
    else 'Normativa'
  end;
$$;

-- Tipo para la insignia: norma, fallo, plenaria, dictamen o doctrina.
create or replace function public.subtipo_de_categoria(categoria text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when lower(categoria) like 'jurisprudencia%' then 'fallo'
    when lower(categoria) like '%plenari%' then 'plenaria'
    when lower(categoria) like 'doctrina%' then 'doctrina'
    when public.clase_de_categoria(categoria) = 'Precedentes' then 'dictamen'
    else 'norma'
  end;
$$;

-- Jerarquía normativa: 1 Constitución Nacional, 2 tratados, 3 Constitución
-- provincial, 4 leyes, 5 decretos, 6 resoluciones, 7 lo demás.
create or replace function public.jerarquia_normativa(tipo text, titulo text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when lower(coalesce(tipo, '') || ' ' || coalesce(titulo, '')) like '%constitución de la nación%'
      or lower(coalesce(titulo, '')) like 'constitución nacional%' then 1
    when lower(coalesce(tipo, '') || ' ' || coalesce(titulo, '')) ~ 'convenci|tratado|pacto' then 2
    when lower(coalesce(tipo, '') || ' ' || coalesce(titulo, '')) like '%constituci%' then 3
    when lower(coalesce(tipo, '') || ' ' || coalesce(titulo, '')) ~ '(^|\W)ley' then 4
    when lower(coalesce(tipo, '') || ' ' || coalesce(titulo, '')) ~ 'decreto' then 5
    when lower(coalesce(tipo, '') || ' ' || coalesce(titulo, '')) ~ '(^|\W)res(\.|olución|oluciones)' then 6
    else 7
  end;
$$;

-- Primer enlace http(s) de un campo url (algunas filas guardan una lista JSON).
create or replace function public.primer_enlace(url text)
returns text
language sql
immutable
set search_path = ''
as $$
  select substring(url from 'https?://[^"\]\s,]+');
$$;

grant execute on function
  public.clase_de_categoria(text),
  public.subtipo_de_categoria(text),
  public.jerarquia_normativa(text, text),
  public.primer_enlace(text)
to authenticated, service_role;

create or replace view public.biblioteca_fuentes
with (security_invoker = true)
as
-- Normas completas.
select
  'norma'::text as tipo,
  n.id as fuente_id,
  'norma'::text as subtipo,
  'Normativa'::text as clase,
  n.titulo,
  n.ambito as organo,
  case when n.sancion ~ '^\d{2}/\d{2}/\d{4}$' then to_date(n.sancion, 'DD/MM/YYYY') end as fecha,
  n.nota as resumen,
  public.primer_enlace(n.url) as url,
  public.primer_enlace(n.url) is not null as enlace_publico,
  public.jerarquia_normativa(n.tipo, n.titulo) as jerarquia,
  n.id as norma_id,
  setweight(to_tsvector('spanish', public.f_unaccent(n.titulo)), 'A') ||
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(n.nota, ''))), 'B') as busqueda
from public.biblioteca_normas n
union all
-- Artículos, con su texto vigente.
select
  'articulo',
  a.id,
  'norma',
  'Normativa',
  n.titulo || ', ' || case when a.orden = 0 then 'preámbulo' else 'art. ' || a.numero end
    || coalesce(' — ' || a.epigrafe, ''),
  n.ambito,
  null::date,
  a.texto_vigente,
  public.primer_enlace(n.url),
  public.primer_enlace(n.url) is not null,
  public.jerarquia_normativa(n.tipo, n.titulo),
  a.norma_id,
  a.busqueda || setweight(to_tsvector('spanish', public.f_unaccent(n.titulo)), 'C')
from public.biblioteca_articulos a
join public.biblioteca_normas n on n.id = a.norma_id
union all
-- Reglamentación de cada artículo.
select
  'reglamentacion',
  r.id::text,
  'norma',
  'Normativa',
  coalesce(r.norma, 'Reglamentación') || coalesce(', art. ' || r.articulo, '')
    || ' (reglamenta ' || n.titulo || ', art. ' || a.numero || ')',
  n.ambito,
  null::date,
  r.texto,
  null::text,
  false,
  5,
  a.norma_id,
  setweight(to_tsvector('spanish', public.f_unaccent(coalesce(r.norma, '') || ' ' || coalesce(r.alcance, ''))), 'A') ||
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(r.texto, ''))), 'B')
from public.biblioteca_reglamentacion r
join public.biblioteca_articulos a on a.id = r.articulo_id
join public.biblioteca_normas n on n.id = a.norma_id
union all
-- Referencias: fallos, plenarias, dictámenes, doctrina y normativa relacionada.
select
  'referencia',
  r.id::text,
  public.subtipo_de_categoria(r.categoria),
  public.clase_de_categoria(r.categoria),
  r.titulo,
  case
    when r.titulo ~* '^STJ\M' then 'Superior Tribunal de Justicia de Tierra del Fuego'
    when r.titulo ~* '^CSJN\M' then 'Corte Suprema de Justicia de la Nación'
    when lower(r.categoria) ~ 'ptn|procuración del tesoro' then 'Procuración del Tesoro de la Nación'
    when lower(r.categoria) like 'fiscalía%' or lower(r.categoria) like '%fiscalía de estado%' then 'Fiscalía de Estado de Tierra del Fuego'
    when lower(r.categoria) like 'oficina nacional de contrataciones%' then 'Oficina Nacional de Contrataciones'
    else r.categoria
  end,
  r.fecha,
  coalesce(
    (select s.regla from public.biblioteca_sumarios s
      where s.referencia_id = r.id and s.estado = 'validado' order by s.orden limit 1),
    r.texto
  ),
  case when r.enlace_interno then null else public.primer_enlace(r.url) end,
  not r.enlace_interno and public.primer_enlace(r.url) is not null,
  case when public.clase_de_categoria(r.categoria) = 'Normativa'
    then public.jerarquia_normativa(r.categoria, r.titulo) end,
  r.norma_id,
  r.busqueda
from public.biblioteca_referencias r
where not r.requiere_revision
union all
-- Código Civil y Comercial comentado: el texto del artículo y el comentario
-- de Infojus (arts. 1 a 2276) en la página que indica el índice.
select
  'ccyc',
  c.articulo::text,
  'doctrina',
  'Doctrina',
  'Código Civil y Comercial de la Nación comentado, art. ' || c.articulo || coalesce(' — ' || c.epigrafe, ''),
  'Infojus, ed. 2022',
  null::date,
  c.texto,
  case
    when i.url_pdf is not null and c.articulo <= 2276
      then regexp_replace(i.url_pdf, '^http://', 'https://') || '#page=' || i.pagina
    else c.fuente_url
  end,
  true,
  null::integer,
  null::text,
  c.busqueda
from public.ccyc_articulos c
left join public.ccyc_indice i on i.articulo = c.articulo;

grant select on public.biblioteca_fuentes to authenticated, service_role;

drop function if exists public.buscar_biblioteca(text, text[], integer[], integer);
create function public.buscar_biblioteca(
  q text default null,
  clases text[] default null,
  voces integer[] default null,
  limite integer default 20
)
returns table (
  tipo text,
  fuente_id text,
  subtipo text,
  clase text,
  titulo text,
  organo text,
  fecha date,
  resumen text,
  url text,
  enlace_publico boolean,
  jerarquia integer,
  rank real,
  norma_id text
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  texto text := nullif(trim(q), '');
  plano text := lower(public.f_unaccent(coalesce(nullif(trim(q), ''), '')));
  consulta tsquery;
  ids_voces integer[];
  t text;
begin
  -- Voces pedidas más las que se llaman como lo buscado (por nombre o sinónimo).
  select coalesce(array_agg(v.id), '{}')
    into ids_voces
    from public.voces v
   where v.activa
     and (
       v.id = any (coalesce(voces, '{}'))
       or (texto is not null and (
         lower(public.f_unaccent(v.nombre)) = plano
         or exists (select 1 from unnest(v.sinonimos) s where lower(public.f_unaccent(s)) = plano)
       ))
     );

  -- Lo buscado, o cualquiera de los nombres y sinónimos de esas voces.
  if texto is not null then
    consulta := websearch_to_tsquery('spanish', public.f_unaccent(texto));
  end if;
  for t in
    select x from public.voces v, unnest(array[v.nombre] || v.sinonimos) x
     where v.id = any (ids_voces)
  loop
    consulta := case
      when consulta is null or numnode(consulta) = 0 then phraseto_tsquery('spanish', public.f_unaccent(t))
      else consulta || phraseto_tsquery('spanish', public.f_unaccent(t))
    end;
  end loop;
  if consulta is not null and numnode(consulta) = 0 then
    consulta := null;
  end if;

  return query
  with candidatas as (
    select
      f.*,
      (select max(case fv.estado when 'validada' then 1.0 else 0.4 end)
         from public.fuente_voces fv
        where fv.fuente_tipo = f.tipo
          and fv.fuente_id = f.fuente_id
          and fv.voz_id = any (ids_voces)
          and fv.estado in ('validada', 'sugerida')) as por_voz,
      case when consulta is not null then ts_rank(f.busqueda, consulta) else 0 end as por_texto,
      case when texto is not null
        then extensions.word_similarity(plano, lower(public.f_unaccent(f.titulo))) else 0 end as por_titulo,
      case when consulta is not null and f.tipo = 'referencia' then exists (
        select 1 from public.biblioteca_sumarios s
         where s.referencia_id::text = f.fuente_id
           and s.estado = 'validado'
           and to_tsvector('spanish', public.f_unaccent(s.supuesto || ' ' || s.regla || ' ' || coalesce(s.fundamento, ''))) @@ consulta
      ) else false end as en_sumario
    from public.biblioteca_fuentes f
    where clases is null or f.clase = any (clases)
  ),
  puntuadas as (
    select
      c.*,
      (c.por_texto + coalesce(c.por_voz, 0) + case when c.por_titulo >= 0.5 then c.por_titulo * 0.5 else 0 end
        + case when c.en_sumario then 0.3 else 0 end)::real as puntaje
    from candidatas c
    where (texto is null and cardinality(ids_voces) = 0)
       or (consulta is not null and c.busqueda @@ consulta)
       or c.por_voz is not null
       or c.por_titulo >= 0.5
       or c.en_sumario
  ),
  numeradas as (
    select p.*, row_number() over (
      partition by p.clase
      order by p.puntaje desc, p.jerarquia nulls last, p.fecha desc nulls last, p.titulo
    ) as n
    from puntuadas p
  )
  select x.tipo, x.fuente_id, x.subtipo, x.clase, x.titulo, x.organo, x.fecha, x.resumen, x.url,
         x.enlace_publico, x.jerarquia, x.puntaje, x.norma_id
    from numeradas x
   where x.n <= greatest(1, least(coalesce(limite, 20), 200))
   order by array_position(array['Normativa', 'Precedentes', 'Fallos', 'Doctrina'], x.clase), x.n;
end;
$$;

grant execute on function public.buscar_biblioteca(text, text[], integer[], integer) to authenticated, service_role;
