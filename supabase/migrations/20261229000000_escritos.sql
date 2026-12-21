-- Escritos: borradores armados con los modelos de la app (src/lib/escritos).
-- Cada escrito pertenece a un caso y, si se armó desde un expediente, a ese
-- expediente. Lo ven y editan los miembros del estudio, como el resto del caso.

create table public.escritos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  caso_id uuid not null references public.casos (id) on delete cascade,
  expediente_id uuid references public.expedientes (id) on delete set null,
  modelo text not null check (length(modelo) between 1 and 60),
  titulo text not null check (length(trim(titulo)) between 1 and 200),
  sumilla text not null default '',
  cuerpo text not null default '' check (length(cuerpo) <= 200000),
  valores jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index escritos_caso_idx on public.escritos (caso_id);
create index escritos_expediente_idx on public.escritos (expediente_id);

create trigger escritos_updated_at
  before update on public.escritos
  for each row execute function public.set_updated_at();

alter table public.escritos enable row level security;

create policy "escritos del estudio" on public.escritos for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (
    user_id in (select public.mis_colegas())
    and public.es_mi_caso(caso_id)
    and public.expediente_del_caso(expediente_id, caso_id)
  );

grant select, insert, update, delete on public.escritos to authenticated;
