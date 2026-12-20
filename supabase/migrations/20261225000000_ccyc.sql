-- Código Civil y Comercial de la Nación comentado.
--
-- ccyc_indice ya existe en el Supabase del proyecto: dice en qué tomo y
-- página del CCyC Comentado de Infojus (2.ª ed., 2022) empieza el comentario
-- de cada artículo (1 a 2276). Acá solo se documenta su esquema.
create table if not exists public.ccyc_indice (
  articulo integer primary key,
  tomo integer,
  pagina integer,
  url_pdf text
);

alter table public.ccyc_indice enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'ccyc_indice') then
    create policy "lectura con sesión" on public.ccyc_indice for select to authenticated using (true);
  end if;
end $$;

grant select on public.ccyc_indice to authenticated;

-- Texto de cada artículo, tomado del texto oficial de la Ley 26.994 en
-- InfoLEG, con su ubicación (libro, título, capítulo, sección). Es de
-- lectura para cualquier usuario con sesión; se carga desde el servidor.
create table if not exists public.ccyc_articulos (
  articulo integer primary key check (articulo between 1 and 2671),
  libro text,
  titulo text,
  capitulo text,
  seccion text,
  epigrafe text,
  texto text not null,
  fuente_url text not null
);

alter table public.ccyc_articulos enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'ccyc_articulos') then
    create policy "lectura con sesión" on public.ccyc_articulos for select to authenticated using (true);
  end if;
end $$;

grant select on public.ccyc_articulos to authenticated;
