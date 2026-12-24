-- Cotejo de citas y matriz de argumentos del tablero.
--
--   - problema_fuentes.cotejada_el: el abogado abrió el documento y comprobó que
--     dice lo que se cita. Vale para la cita tal como está guardada (pasaje y
--     página), por eso esa fila no se reemplaza al reanalizar.
--   - problema_argumentos: cada argumento del caso con su fundamento, la
--     objeción previsible y la respuesta. Los escribe el abogado, no la IA.
--   - argumento_fuentes: qué fuentes lo sostienen y cuáles juegan en contra.
--
-- «Reanalizar» borraba toda fuente sin decisión y todo problema propuesto. Las
-- dos funciones del final conservan aquello en lo que el abogado ya trabajó.
--
-- Depende de 20270102000000_tablero_analisis.sql y de
-- 20270111000000_preguntas_averiguadas.sql.

-- ---------------------------------------------------------------------------
-- Cita cotejada
-- ---------------------------------------------------------------------------

alter table public.problema_fuentes
  add column if not exists cotejada_el timestamptz,
  add column if not exists cotejada_por uuid references auth.users (id) on delete set null;

-- Quién y cuándo lo pone la base, no la app.
create or replace function public.firmar_cotejo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.cotejada_el is null then
    new.cotejada_por := null;
  elsif old.cotejada_el is null then
    new.cotejada_el := now();
    new.cotejada_por := (select auth.uid());
  else
    new.cotejada_el := old.cotejada_el;
  end if;
  return new;
end;
$$;

create trigger problema_fuentes_firmar_cotejo
  before update of cotejada_el on public.problema_fuentes
  for each row execute function public.firmar_cotejo();

grant update (cotejada_el) on public.problema_fuentes to authenticated;

-- ---------------------------------------------------------------------------
-- Argumentos
-- ---------------------------------------------------------------------------

create table public.problema_argumentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problema_id uuid not null references public.problemas (id) on delete cascade,
  orden integer not null default 0,
  -- Pueden quedar vacíos mientras se arma: la app dice qué falta.
  titulo text not null default '' check (length(titulo) <= 300),
  fundamento text not null default '' check (length(fundamento) <= 10000),
  objecion text not null default '' check (length(objecion) <= 10000),
  respuesta text not null default '' check (length(respuesta) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index problema_argumentos_problema_idx on public.problema_argumentos (problema_id, orden);

create trigger problema_argumentos_updated_at
  before update on public.problema_argumentos
  for each row execute function public.set_updated_at();

create table public.argumento_fuentes (
  argumento_id uuid not null references public.problema_argumentos (id) on delete cascade,
  fuente_id uuid not null references public.problema_fuentes (id) on delete cascade,
  papel text not null check (papel in ('fundamento', 'objecion')),
  created_at timestamptz not null default now(),
  primary key (argumento_id, fuente_id)
);

create index argumento_fuentes_fuente_idx on public.argumento_fuentes (fuente_id);

-- La fuente tiene que ser del mismo problema que el argumento. Corre con los
-- permisos de quien llama: solo encuentra argumentos y fuentes de su estudio.
create or replace function public.fuente_del_argumento(p_argumento_id uuid, p_fuente_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.problema_argumentos a
    join public.problema_fuentes f on f.problema_id = a.problema_id
    where a.id = p_argumento_id and f.id = p_fuente_id
  );
$$;

revoke execute on function public.fuente_del_argumento(uuid, uuid) from public, anon;
grant execute on function public.fuente_del_argumento(uuid, uuid) to authenticated, service_role;

alter table public.problema_argumentos enable row level security;
alter table public.argumento_fuentes enable row level security;

create policy "argumentos del estudio" on public.problema_argumentos
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

create policy "fuentes de argumentos del estudio" on public.argumento_fuentes
  for all to authenticated
  using (public.fuente_del_argumento(argumento_id, fuente_id))
  with check (public.fuente_del_argumento(argumento_id, fuente_id));

revoke all on public.problema_argumentos, public.argumento_fuentes from anon, authenticated;
grant select, delete on public.problema_argumentos, public.argumento_fuentes to authenticated;
grant insert (problema_id, orden, titulo, fundamento, objecion, respuesta) on public.problema_argumentos to authenticated;
grant update (orden, titulo, fundamento, objecion, respuesta) on public.problema_argumentos to authenticated;
grant insert (argumento_id, fuente_id, papel) on public.argumento_fuentes to authenticated;
grant update (papel) on public.argumento_fuentes to authenticated;
grant select, insert, update, delete on public.problema_argumentos, public.argumento_fuentes to service_role;

-- ---------------------------------------------------------------------------
-- Reanalizar sin perder trabajo (las llama solo el servidor)
-- ---------------------------------------------------------------------------

-- Borra las fuentes que el abogado no decidió, no cotejó ni usó en un argumento.
create or replace function public.limpiar_fuentes_del_problema(p_problema_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.problema_fuentes f
  where f.problema_id = p_problema_id
    and f.decision is null
    and f.cotejada_el is null
    and not exists (select 1 from public.argumento_fuentes a where a.fuente_id = f.id);
$$;

-- Borra los problemas propuestos en los que todavía no se trabajó.
create or replace function public.limpiar_problemas_propuestos(p_consulta_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.problemas p
  where p.consulta_id = p_consulta_id
    and p.estado = 'propuesto'
    and p.preguntas_averiguadas = '{}'
    and not exists (select 1 from public.problema_argumentos a where a.problema_id = p.id)
    and not exists (select 1 from public.problema_fuentes f where f.problema_id = p.id and f.cotejada_el is not null);
$$;

revoke execute on function public.limpiar_fuentes_del_problema(uuid) from public, anon, authenticated;
revoke execute on function public.limpiar_problemas_propuestos(uuid) from public, anon, authenticated;
grant execute on function public.limpiar_fuentes_del_problema(uuid) to service_role;
grant execute on function public.limpiar_problemas_propuestos(uuid) to service_role;
