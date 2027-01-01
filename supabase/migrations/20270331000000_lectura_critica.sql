-- La lectura crítica de un escrito: la IA lo lee como si fuera el abogado de la
-- otra parte y marca por dónde lo atacaría. Una fila por lectura. La escribe la
-- función lectura-critica; el abogado solo anota qué hizo con cada punto.

create table public.escrito_lecturas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  problema_id uuid not null references public.problemas (id) on delete cascade,
  escrito_id uuid not null references public.problema_escritos (id) on delete cascade,
  estado text not null default 'leyendo' check (estado in ('leyendo', 'listo', 'error')),
  error text,
  resumen text,
  -- Ver el tipo PuntoCritico en supabase/functions/_shared/lectura-critica.ts.
  puntos jsonb not null default '[]' check (jsonb_typeof(puntos) = 'array'),
  -- { "0": "pedido", "1": "corregido", "2": "descartado" }: el número es el lugar en puntos.
  decisiones jsonb not null default '{}' check (jsonb_typeof(decisiones) = 'object'),
  -- Lo que costó, con lo aprovechado ya convertido a entrada común.
  modelo text,
  tokens_entrada integer,
  tokens_salida integer,
  created_at timestamptz not null default now(),
  hecho_at timestamptz,
  check (estado <> 'listo' or resumen is not null)
);

create index escrito_lecturas_escrito_idx on public.escrito_lecturas (escrito_id, created_at);
create index escrito_lecturas_problema_idx on public.escrito_lecturas (problema_id);
create index escrito_lecturas_user_idx on public.escrito_lecturas (user_id);
-- De a una por escrito: dos toques seguidos no gastan dos veces.
create unique index escrito_lecturas_una_por_vez on public.escrito_lecturas (escrito_id) where estado = 'leyendo';

alter table public.escrito_lecturas enable row level security;

create policy "lecturas del estudio" on public.escrito_lecturas
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

-- Como en todas las tablas: con la verificación en dos pasos pendiente no se lee nada.
create policy "dos pasos" on public.escrito_lecturas as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));

revoke all on public.escrito_lecturas from anon, authenticated;
grant select on public.escrito_lecturas to authenticated;
grant update (decisiones) on public.escrito_lecturas to authenticated;
grant select, insert, update, delete on public.escrito_lecturas to service_role;
