-- Guías por materia, enlace por artículo y lectura de la Biblioteca desde el
-- servidor. No borra ni cambia ningún dato existente.

-- 1. Enlace de cada artículo a la página del texto oficial (…pdf#page=N), para
--    mostrarlo al lado de la cita. Nulo: se usa el enlace de la norma.
alter table public.biblioteca_articulos add column if not exists url text;

-- 2. Guía de cada materia: lo que la app lee antes de analizar un caso.
--    El texto se escribe en supabase/datos/guias/<materia>.md y se carga con
--    supabase/datos/guias.sql (scripts/guias-a-sql.py).
create table if not exists public.guias_materia (
  materia text primary key,
  titulo text not null check (length(trim(titulo)) > 0),
  -- Palabras que identifican la materia de un problema (sin acentos, minúsculas).
  alias text[] not null check (cardinality(alias) > 0),
  -- Artículos de la Biblioteca que se ofrecen siempre en esa materia.
  articulos text[] not null default '{}',
  contenido text not null check (length(trim(contenido)) > 0),
  -- El servidor solo usa las guías vigentes.
  estado text not null default 'borrador' check (estado in ('borrador', 'vigente')),
  actualizada_at timestamptz not null default now()
);

alter table public.guias_materia enable row level security;

drop policy if exists "lectura con sesión" on public.guias_materia;
create policy "lectura con sesión" on public.guias_materia for select to authenticated using (true);

revoke all on public.guias_materia from anon, authenticated;
grant select on public.guias_materia to authenticated;
grant select on public.guias_materia to service_role;

-- 3. analizar-consulta corre con la clave de servicio y buscar_biblioteca usa
--    los permisos de quien llama: sin esto el Tablero no puede leer la
--    Biblioteca ni el Código Civil y Comercial, y se queda solo con la web.
grant select on
  public.biblioteca_normas,
  public.biblioteca_articulos,
  public.biblioteca_reglamentacion,
  public.biblioteca_referencias,
  public.biblioteca_sumarios,
  public.fuente_voces,
  public.voces,
  public.ccyc_articulos,
  public.ccyc_indice
to service_role;
