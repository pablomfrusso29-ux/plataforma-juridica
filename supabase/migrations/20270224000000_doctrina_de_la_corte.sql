-- Doctrina de la Corte ordenada por tema, tomada de dos recopilaciones de su
-- Secretaría de Jurisprudencia: «Recurso Extraordinario» (al 22/12/2026) y
-- «Principio de progresividad» (septiembre de 2021). Pedido de Pablo del 28/12/2026.
--
-- La ven solo las cuentas de fallos_prueba_lectores hasta confirmar las
-- condiciones de la Corte para reutilizar los textos. Los datos se cargan
-- aparte. Para deshacerla alcanza con borrar las tres tablas y sus funciones.

create table public.doctrina_temas (
  -- El número del índice de la Corte («7.5.2»). «P» es progresividad.
  codigo text primary key check (codigo ~ '^(\d+|P)(\.\d+)*$'),
  orden integer not null unique,
  titulo text not null,
  pagina integer not null check (pagina > 0),
  -- Las normas y aclaraciones que la Corte pone antes de los criterios.
  notas text[] not null default '{}'
);

create table public.doctrina_criterios (
  id integer primary key,
  tema text not null references public.doctrina_temas (codigo),
  pagina integer not null check (pagina > 0),
  -- Tal como lo publicó la Corte.
  texto text not null,
  -- Un voto o una disidencia no es doctrina de la mayoría: nunca se muestra sin decirlo.
  origen text not null check (origen in ('corte', 'voto', 'disidencia', 'reseña')),
  firmantes text,
  remite_dictamen boolean not null,
  -- Otros temas donde la Corte repite el mismo texto.
  tambien_en text[] not null default '{}',
  busqueda tsvector generated always as (to_tsvector('spanish'::regconfig, public.f_unaccent(texto))) stored
);

create table public.doctrina_citas (
  criterio_id integer not null references public.doctrina_criterios (id) on delete cascade,
  orden integer not null check (orden > 0),
  -- null: la recopilación trae el enlace sin la cita.
  cita text,
  -- «Disidencia del juez…» o el nombre del fallo, cuando el enlace lo aclara.
  aclaracion text,
  url text not null check (url ~ '^https?://sj(consulta)?\.csjn\.gov\.ar/'),
  -- Si ese fallo está en la app con texto completo.
  fallo_id text references public.fallos_prueba (id) on delete set null,
  primary key (criterio_id, orden)
);
create index doctrina_criterios_tema_idx on public.doctrina_criterios (tema);
create index doctrina_criterios_busqueda_idx on public.doctrina_criterios using gin (busqueda);
create index doctrina_citas_cita_idx on public.doctrina_citas (cita);
create index doctrina_citas_fallo_idx on public.doctrina_citas (fallo_id);

alter table public.doctrina_temas enable row level security;
alter table public.doctrina_criterios enable row level security;
alter table public.doctrina_citas enable row level security;
create policy "solo lectores" on public.doctrina_temas
  for select to authenticated using (exists (select 1 from public.fallos_prueba_lectores));
create policy "solo lectores" on public.doctrina_criterios
  for select to authenticated using (exists (select 1 from public.fallos_prueba_lectores));
create policy "solo lectores" on public.doctrina_citas
  for select to authenticated using (exists (select 1 from public.fallos_prueba_lectores));

revoke all on public.doctrina_temas, public.doctrina_criterios, public.doctrina_citas from anon, authenticated;
grant select on public.doctrina_temas, public.doctrina_criterios, public.doctrina_citas to authenticated;
grant all on public.doctrina_temas, public.doctrina_criterios, public.doctrina_citas to service_role;

/**
 * Los criterios que coinciden, por cita («328:1108», un expediente) o por
 * palabras. Sin texto, todos. p_origen: «corte» o «individual» (votos y disidencias).
 */
create function public.doctrina_que_coincide(q text, p_origen text)
returns table (id integer, tema text, nota real)
language plpgsql
stable
set search_path = ''
as $$
declare
  texto_q text := nullif(btrim(q), '');
  tomo text[] := regexp_match(texto_q, '^(?:fallos\s*:?\s*)?(\d{2,3})\s*:\s*(\d+)$', 'i');
  por_expediente boolean := coalesce(texto_q ~ '\d{4,}/\d{4}' or texto_q ~* '\m[a-z]\. ?\d+\. [xvli]+\M', false);
  consulta tsquery;
begin
  if tomo is null and not por_expediente and texto_q is not null then
    consulta := websearch_to_tsquery('spanish', public.f_unaccent(texto_q));
  end if;
  return query
  select c.id, c.tema, case when consulta is null then 0::real else ts_rank(c.busqueda, consulta) end
  from public.doctrina_criterios c
  where (p_origen is null or (p_origen = 'individual') = (c.origen in ('voto', 'disidencia')))
    and case
      when texto_q is null then true
      when tomo is not null then exists (
        select 1 from public.doctrina_citas x where x.criterio_id = c.id and x.cita = 'Fallos: ' || tomo[1] || ':' || tomo[2])
      when por_expediente then exists (
        select 1 from public.doctrina_citas x where x.criterio_id = c.id and strpos(lower(x.cita), lower(texto_q)) > 0)
      else c.busqueda @@ consulta
    end;
end $$;

/** Cuántos criterios coinciden en cada tema. */
create function public.contar_doctrina(q text default null, p_origen text default null)
returns table (tema text, cantidad bigint)
language sql
stable
set search_path = ''
as $$
  select d.tema, count(*) from public.doctrina_que_coincide(q, p_origen) d group by d.tema
$$;

/** Los criterios de un tema y sus subtemas, con sus citas. Lo buscado sale marcado con ⟦ ⟧. */
create function public.buscar_doctrina(q text default null, p_tema text default null, p_origen text default null, limite integer default 30)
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
    (select coalesce(jsonb_agg(jsonb_build_object('cita', x.cita, 'aclaracion', x.aclaracion, 'url', x.url, 'fallo_id', x.fallo_id)
        order by x.orden), '[]') from public.doctrina_citas x where x.criterio_id = c.id)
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

revoke execute on function public.doctrina_que_coincide(text, text), public.contar_doctrina(text, text),
  public.buscar_doctrina(text, text, text, integer) from public, anon;
grant execute on function public.doctrina_que_coincide(text, text), public.contar_doctrina(text, text),
  public.buscar_doctrina(text, text, text, integer) to authenticated, service_role;
