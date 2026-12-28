-- La búsqueda de la Biblioteca comparaba lo escrito con el título de cada artículo, uno por
-- uno: con 83.000 artículos era casi toda la demora (3,4 de 4,6 segundos). Ahora los títulos
-- están guardados aparte, con un índice. Devuelve lo mismo que antes.
-- Prueba: supabase/tests/99zl-titulos-de-la-biblioteca.sql

create table public.biblioteca_titulos (
  articulo_id text primary key references public.biblioteca_articulos (id) on update cascade on delete cascade,
  titulo text not null
);
comment on table public.biblioteca_titulos is
  'Título de cada artículo como lo muestra biblioteca_fuentes, en minúsculas y sin acentos, para buscarlo con índice. La mantienen los disparadores.';

alter table public.biblioteca_titulos enable row level security;
create policy "lectura para usuarios con sesión" on public.biblioteca_titulos for select to authenticated using (true);
revoke all on public.biblioteca_titulos from public, anon, authenticated;
grant select on public.biblioteca_titulos to authenticated, service_role;

-- El mismo título que arma la vista biblioteca_fuentes.
create function public.titulo_de_articulo(norma text, orden integer, numero text, epigrafe text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(public.f_unaccent(
    norma || ', ' || case when orden = 0 then 'preámbulo' else 'art. ' || numero end || coalesce(' — ' || epigrafe, '')));
$$;

insert into public.biblioteca_titulos (articulo_id, titulo)
select a.id, public.titulo_de_articulo(n.titulo, a.orden, a.numero, a.epigrafe)
  from public.biblioteca_articulos a
  join public.biblioteca_normas n on n.id = a.norma_id;

create index biblioteca_titulos_titulo_idx on public.biblioteca_titulos using gin (titulo extensions.gin_trgm_ops);

create function public.guardar_titulo_de_articulo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'biblioteca_normas' then
    update public.biblioteca_titulos t
       set titulo = public.titulo_de_articulo(new.titulo, a.orden, a.numero, a.epigrafe)
      from public.biblioteca_articulos a
     where a.norma_id = new.id and t.articulo_id = a.id;
  else
    insert into public.biblioteca_titulos (articulo_id, titulo)
    select new.id, public.titulo_de_articulo(n.titulo, new.orden, new.numero, new.epigrafe)
      from public.biblioteca_normas n
     where n.id = new.norma_id
    on conflict (articulo_id) do update set titulo = excluded.titulo;
  end if;
  return null;
end;
$$;
revoke execute on function public.guardar_titulo_de_articulo() from public, anon, authenticated;

create trigger biblioteca_articulos_titulo
  after insert or update of norma_id, orden, numero, epigrafe on public.biblioteca_articulos
  for each row execute function public.guardar_titulo_de_articulo();
create trigger biblioteca_normas_titulo
  after update of titulo on public.biblioteca_normas
  for each row when (old.titulo is distinct from new.titulo) execute function public.guardar_titulo_de_articulo();

create or replace function public.buscar_biblioteca(q text default null, clases text[] default null, voces integer[] default null, limite integer default 20, jurisdiccion text default 'tdf')
returns table (tipo text, fuente_id text, subtipo text, clase text, titulo text, organo text, fecha date, resumen text, url text, enlace_publico boolean, jerarquia integer, rank real, norma_id text)
language plpgsql
stable
set search_path to ''
set pg_trgm.word_similarity_threshold to 0.5
as $$
declare
  texto text := nullif(trim(q), '');
  plano text := lower(public.f_unaccent(coalesce(nullif(trim(q), ''), '')));
  consulta tsquery;
  ids_voces integer[];
  t text;
  -- Ámbitos que no son los de la búsqueda.
  ajenos text[] := case when buscar_biblioteca.jurisdiccion = 'todas' then '{}' else array(
    select a.ambito
      from (values ('tdf', 'Tierra del Fuego'), ('mendoza', 'Mendoza'), ('cordoba', 'Córdoba'),
                   ('pba', 'Provincia de Buenos Aires'), ('caba', 'Ciudad de Buenos Aires'),
                   ('nacion', 'Justicia nacional y federal')) a (codigo, ambito)
     where a.codigo is distinct from buscar_biblioteca.jurisdiccion
  ) end;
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
  -- El parecido con el título de cada artículo se busca en el índice: calcularlo
  -- artículo por artículo era lo que más tardaba.
  con_titulo as materialized (
    select t.articulo_id, extensions.word_similarity(plano, t.titulo) as parecido
      from public.biblioteca_titulos t
     where texto is not null
       and t.titulo operator(extensions.%>) plano
  ),
  candidatas as (
    select
      f.*,
      v.por_voz,
      case
        when f.tipo = 'articulo' then coalesce(t.parecido, 0)
        when texto is not null then extensions.word_similarity(plano, lower(public.f_unaccent(f.titulo)))
        else 0
      end as por_titulo,
      (s.fuente_id is not null) as en_sumario
    from public.biblioteca_fuentes f
    left join con_voz v on v.fuente_tipo = f.tipo and v.fuente_id = f.fuente_id
    left join con_titulo t on f.tipo = 'articulo' and t.articulo_id = f.fuente_id
    left join con_sumario s on f.tipo = 'referencia' and s.fuente_id = f.fuente_id
    where (clases is null or f.clase = any (clases))
      and (f.tipo not in ('norma', 'articulo', 'reglamentacion') or f.organo is null or f.organo <> all (ajenos))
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

analyze public.biblioteca_titulos;
