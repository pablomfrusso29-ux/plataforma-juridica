-- Sumarios de las referencias de la biblioteca normativa.
--
-- Cada referencia (un fallo, un dictamen, una resolución plenaria) puede tener
-- varios sumarios: el supuesto de hecho, la regla que resulta y su
-- fundamento. Los redacta un editor y solo se muestran una vez validados.
-- Las personas se nombran por su rol (actora, demandada, agente), nunca por
-- su nombre.
--
-- Editor: usuario con "rol": "editor" en app_metadata. Ese dato solo lo puede
-- poner el servidor (panel de Supabase o clave secreta), no el propio usuario:
--   update auth.users
--   set raw_app_meta_data = raw_app_meta_data || '{"rol": "editor"}'
--   where id = '<id del usuario>';

create or replace function public.es_editor_biblioteca()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'rol', '') = 'editor';
$$;

grant execute on function public.es_editor_biblioteca() to authenticated;

create table public.biblioteca_sumarios (
  id uuid primary key default gen_random_uuid(),
  referencia_id bigint not null references public.biblioteca_referencias (id) on delete cascade,
  orden integer not null default 1,
  supuesto text not null check (length(trim(supuesto)) > 0),
  regla text not null check (length(trim(regla)) > 0),
  fundamento text,
  voces text[] not null default '{}',
  estado text not null default 'borrador' check (estado in ('borrador', 'validado')),
  validado_por uuid references auth.users (id) on delete set null,
  validado_el timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Un sumario validado dice quién y cuándo lo validó.
  check (estado = 'borrador' or (validado_por is not null and validado_el is not null))
);

create index biblioteca_sumarios_referencia_idx on public.biblioteca_sumarios (referencia_id, orden);
create index biblioteca_sumarios_voces_idx on public.biblioteca_sumarios using gin (voces);

create trigger biblioteca_sumarios_updated_at
  before update on public.biblioteca_sumarios
  for each row execute function public.set_updated_at();

alter table public.biblioteca_sumarios enable row level security;

-- Cualquiera con sesión lee los validados; los editores leen también los borradores.
create policy "lectura de sumarios" on public.biblioteca_sumarios
  for select to authenticated
  using (estado = 'validado' or (select public.es_editor_biblioteca()));

create policy "escritura de editores" on public.biblioteca_sumarios
  for all to authenticated
  using ((select public.es_editor_biblioteca()))
  with check ((select public.es_editor_biblioteca()));

grant select, insert, update, delete on public.biblioteca_sumarios to authenticated;

-- Fecha en que se consultó la fuente oficial de cada referencia (se muestra al
-- pie de la ficha). Las cargadas hasta hoy se consultaron al armar la
-- biblioteca.
alter table public.biblioteca_referencias add column if not exists consultada_el date;
update public.biblioteca_referencias set consultada_el = date '2026-12-20' where consultada_el is null;
