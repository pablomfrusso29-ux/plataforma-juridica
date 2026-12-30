-- El cuadro «Qué dice la demanda / Qué le contestamos»: uno por problema. Lo
-- escribe la función cuadro-demanda; el abogado solo cambia «cambios», así lo que
-- propuso la IA queda como estaba y se puede volver atrás.

create table public.problema_cuadros (
  problema_id uuid primary key references public.problemas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Los documentos de la consulta que son la demanda.
  documentos uuid[] not null check (cardinality(documentos) between 1 and 10),
  estado text not null default 'generando' check (estado in ('generando', 'listo', 'error')),
  error text,
  iniciado_at timestamptz not null default now(),
  hecho_at timestamptz,
  modelo text,
  -- Ver el tipo Cuadro en supabase/functions/_shared/cuadro.ts.
  cuadro jsonb check (jsonb_typeof(cuadro) = 'object'),
  -- { "P3": { postura, respuesta } }
  cambios jsonb not null default '{}' check (jsonb_typeof(cambios) = 'object'),
  check (estado <> 'listo' or cuadro is not null)
);

create index problema_cuadros_user_idx on public.problema_cuadros (user_id);

alter table public.problema_cuadros enable row level security;

create policy "cuadros del estudio" on public.problema_cuadros
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

revoke all on public.problema_cuadros from anon, authenticated;
grant select on public.problema_cuadros to authenticated;
grant update (cambios) on public.problema_cuadros to authenticated;
grant select, insert, update, delete on public.problema_cuadros to service_role;

-- Como en todas las tablas: con la verificación en dos pasos pendiente no se lee nada.
create policy "dos pasos" on public.problema_cuadros as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));
