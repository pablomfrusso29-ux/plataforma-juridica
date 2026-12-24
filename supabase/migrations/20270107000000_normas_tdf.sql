-- Normas de Tierra del Fuego: catálogo completo (vigentes o no) y búsqueda de
-- la Biblioteca preparada para miles de artículos. No borra ni cambia datos.
--
-- Los datos se arman con scripts/normas-tdf-desde-argentina.py.

-- ---------------------------------------------------------------------------
-- 1. Catálogo
-- ---------------------------------------------------------------------------
-- Todas las normas del índice de SAIJ, con su estado. Va en una tabla aparte de
-- biblioteca_normas porque la Biblioteca y el tablero tratan como derecho
-- vigente todo lo que hay en esa.
create table if not exists public.normas_catalogo (
  -- Identificador de SAIJ. El número de ley no alcanza: las territoriales
  -- (hasta 1991) y las provinciales repiten numeración.
  saij_id text primary key,
  -- Nulo en la Constitución.
  numero integer,
  tipo text not null,
  territorial boolean not null default false,
  titulo text not null,
  temas text,
  -- Tal como lo informa SAIJ: «Vigente, de alcance general», «Derogada», etc.
  estado text not null,
  sancion date,
  publicacion date,
  url text not null check (url ~* '^https?://'),
  -- Norma de la Biblioteca que tiene el texto, si está cargado.
  norma_id text references public.biblioteca_normas (id) on delete set null
);

create index if not exists normas_catalogo_numero_idx on public.normas_catalogo (numero);
create index if not exists normas_catalogo_norma_idx on public.normas_catalogo (norma_id);

alter table public.normas_catalogo enable row level security;

drop policy if exists "lectura con sesión" on public.normas_catalogo;
create policy "lectura con sesión" on public.normas_catalogo for select to authenticated using (true);

revoke all on public.normas_catalogo from anon, authenticated;
grant select on public.normas_catalogo to authenticated;
grant select on public.normas_catalogo to service_role;

-- ---------------------------------------------------------------------------
-- 2. Búsqueda
-- ---------------------------------------------------------------------------
-- Una ley cuyo título nombra un convenio o un pacto sigue siendo una ley.
create or replace function public.jerarquia_normativa(tipo text, titulo text)
returns integer
language sql
immutable
set search_path to ''
as $$
  select case
    when lower(coalesce(titulo, '')) ~ '^ley\M' then 4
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

-- Lo que la vista calculaba de nuevo por cada artículo, guardado en la norma.
alter table public.biblioteca_normas
  add column if not exists busqueda_titulo tsvector
    generated always as (setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(titulo)), 'C'::"char")) stored,
  add column if not exists enlace text generated always as (public.primer_enlace(url)) stored,
  add column if not exists jerarquia integer generated always as (public.jerarquia_normativa(tipo, titulo)) stored;

-- Mismas columnas y mismos resultados que antes.
create or replace view public.biblioteca_fuentes with (security_invoker = true) as
 select 'norma'::text as tipo,
    n.id as fuente_id,
    'norma'::text as subtipo,
    'Normativa'::text as clase,
    n.titulo,
    n.ambito as organo,
    case when n.sancion ~ '^\d{2}/\d{2}/\d{4}$'::text then to_date(n.sancion, 'DD/MM/YYYY'::text) else null::date end as fecha,
    n.nota as resumen,
    public.primer_enlace(n.url) as url,
    (public.primer_enlace(n.url) is not null) as enlace_publico,
    public.jerarquia_normativa(n.tipo, n.titulo) as jerarquia,
    n.id as norma_id,
    (setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(n.titulo)), 'A'::"char") || setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(coalesce(n.nota, ''::text))), 'B'::"char")) as busqueda
   from public.biblioteca_normas n
union all
 select 'articulo'::text,
    a.id,
    'norma'::text,
    'Normativa'::text,
    n.titulo || ', '::text || case when a.orden = 0 then 'preámbulo'::text else 'art. '::text || a.numero end || coalesce(' — '::text || a.epigrafe, ''::text),
    n.ambito,
    null::date,
    a.texto_vigente,
    n.enlace,
    (n.enlace is not null),
    n.jerarquia,
    a.norma_id,
    (a.busqueda || n.busqueda_titulo)
   from public.biblioteca_articulos a
     join public.biblioteca_normas n on n.id = a.norma_id
union all
 select 'reglamentacion'::text,
    r.id::text,
    'norma'::text,
    'Normativa'::text,
    coalesce(r.norma, 'Reglamentación'::text) || coalesce(', art. '::text || r.articulo, ''::text) || ' (reglamenta '::text || n.titulo || ', art. '::text || a.numero || ')'::text,
    n.ambito,
    null::date,
    r.texto,
    null::text,
    false,
    5,
    a.norma_id,
    (setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(coalesce(r.norma, ''::text) || ' '::text || coalesce(r.alcance, ''::text))), 'A'::"char") || setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(coalesce(r.texto, ''::text))), 'B'::"char"))
   from public.biblioteca_reglamentacion r
     join public.biblioteca_articulos a on a.id = r.articulo_id
     join public.biblioteca_normas n on n.id = a.norma_id
union all
 select 'referencia'::text,
    r.id::text,
    public.subtipo_de_categoria(r.categoria),
    public.clase_de_categoria(r.categoria),
    r.titulo,
    case
      when r.titulo ~* '^STJ\M'::text then 'Superior Tribunal de Justicia de Tierra del Fuego'::text
      when r.titulo ~* '^CSJN\M'::text then 'Corte Suprema de Justicia de la Nación'::text
      when lower(r.categoria) ~ 'ptn|procuración del tesoro'::text then 'Procuración del Tesoro de la Nación'::text
      when lower(r.categoria) ~~ 'fiscalía%'::text or lower(r.categoria) ~~ '%fiscalía de estado%'::text then 'Fiscalía de Estado de Tierra del Fuego'::text
      when lower(r.categoria) ~~ 'oficina nacional de contrataciones%'::text then 'Oficina Nacional de Contrataciones'::text
      else r.categoria
    end,
    r.fecha,
    coalesce((select s.regla from public.biblioteca_sumarios s where s.referencia_id = r.id and s.estado = 'validado'::text order by s.orden limit 1), r.texto),
    case when r.enlace_interno then null::text else public.primer_enlace(r.url) end,
    (not r.enlace_interno and public.primer_enlace(r.url) is not null),
    case when public.clase_de_categoria(r.categoria) = 'Normativa'::text then public.jerarquia_normativa(r.categoria, r.titulo) else null::integer end,
    r.norma_id,
    r.busqueda
   from public.biblioteca_referencias r
  where not r.requiere_revision
union all
 select 'ccyc'::text,
    c.articulo::text,
    'doctrina'::text,
    'Doctrina'::text,
    'Código Civil y Comercial de la Nación comentado, art. '::text || c.articulo || coalesce(' — '::text || c.epigrafe, ''::text),
    'Infojus, ed. 2022'::text,
    null::date,
    c.texto,
    case when i.url_pdf is not null and c.articulo <= 2276 then regexp_replace(i.url_pdf, '^http://'::text, 'https://'::text) || '#page='::text || i.pagina else c.fuente_url end,
    true,
    null::integer,
    null::text,
    c.busqueda
   from public.ccyc_articulos c
     left join public.ccyc_indice i on i.articulo = c.articulo;

-- Misma firma y mismos resultados que antes; solo cambia cómo se calcula.
create or replace function public.buscar_biblioteca(q text default null, clases text[] default null, voces integer[] default null, limite integer default 20)
returns table (tipo text, fuente_id text, subtipo text, clase text, titulo text, organo text, fecha date, resumen text, url text, enlace_publico boolean, jerarquia integer, rank real, norma_id text)
language plpgsql
stable
set search_path to ''
as $$
declare
  texto text := nullif(trim(q), '');
  plano text := lower(public.f_unaccent(coalesce(nullif(trim(q), ''), '')));
  consulta tsquery;
  ids_voces integer[];
  t text;
begin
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
  -- Las voces y los sumarios que coinciden se buscan una sola vez, y el puntaje
  -- del texto se calcula solo para lo que coincide: con miles de artículos,
  -- hacerlo fila por fila era lo que más tardaba.
  with con_voz as materialized (
    select fv.fuente_tipo, fv.fuente_id, max(case fv.estado when 'validada' then 1.0 else 0.4 end) as por_voz
      from public.fuente_voces fv
     where fv.voz_id = any (ids_voces)
       and fv.estado in ('validada', 'sugerida')
     group by 1, 2
  ),
  con_sumario as materialized (
    select distinct s.referencia_id::text as fuente_id
      from public.biblioteca_sumarios s
     where consulta is not null
       and s.estado = 'validado'
       and to_tsvector('spanish', public.f_unaccent(s.supuesto || ' ' || s.regla || ' ' || coalesce(s.fundamento, ''))) @@ consulta
  ),
  candidatas as (
    select
      f.*,
      v.por_voz,
      case when texto is not null
        then extensions.word_similarity(plano, lower(public.f_unaccent(f.titulo))) else 0 end as por_titulo,
      (s.fuente_id is not null) as en_sumario
    from public.biblioteca_fuentes f
    left join con_voz v on v.fuente_tipo = f.tipo and v.fuente_id = f.fuente_id
    left join con_sumario s on f.tipo = 'referencia' and s.fuente_id = f.fuente_id
    where clases is null or f.clase = any (clases)
  ),
  puntuadas as (
    select
      c.*,
      (case when consulta is not null then ts_rank(c.busqueda, consulta) else 0 end
        + coalesce(c.por_voz, 0) + case when c.por_titulo >= 0.5 then c.por_titulo * 0.5 else 0 end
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
