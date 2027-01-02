-- La hoja «Qué decirle a tu cliente»: una por problema. La arma la función
-- hoja-cliente con el análisis ya hecho; el abogado solo cambia «cambios» (el
-- camino que mira, lo que corrigió y lo que tildó), así la propuesta queda como
-- estaba y se puede volver atrás.

create table public.problema_hojas (
  problema_id uuid primary key references public.problemas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  estado text not null default 'generando' check (estado in ('generando', 'listo', 'error')),
  error text,
  iniciado_at timestamptz not null default now(),
  hecho_at timestamptz,
  modelo text,
  -- Con qué análisis se armó, para avisar si cambió (huellaDelAnalisis).
  huella text,
  -- Ver el tipo HojaCliente en supabase/functions/_shared/hoja-cliente.ts.
  hoja jsonb check (jsonb_typeof(hoja) = 'object'),
  cambios jsonb not null default '{}' check (jsonb_typeof(cambios) = 'object'),
  check (estado <> 'listo' or hoja is not null)
);

create index problema_hojas_user_idx on public.problema_hojas (user_id);

alter table public.problema_hojas enable row level security;

create policy "hojas del estudio" on public.problema_hojas
  for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (user_id in (select public.mis_colegas()) and public.es_mi_problema(problema_id));

revoke all on public.problema_hojas from anon, authenticated;
grant select on public.problema_hojas to authenticated;
grant update (cambios) on public.problema_hojas to authenticated;
grant select, insert, update, delete on public.problema_hojas to service_role;

-- Como en todas las tablas: con la verificación en dos pasos pendiente no se lee nada.
create policy "dos pasos" on public.problema_hojas as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));
