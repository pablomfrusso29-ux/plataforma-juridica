-- Índices del Banco Central para actualizar créditos laborales. Los trae la función
-- indices-bcra; la app solo lee, y solo los días que necesita.

create table public.indices_diarios (
  -- cer: inflación. pasiva55: tasa del art. 55 de la Ley 27.802 (Resolución 45/26
  -- del Directorio del BCRA). pasiva: Comunicado 14.290. Las tasas son acumuladas, en %.
  serie text not null check (serie in ('cer', 'pasiva55', 'pasiva')),
  fecha date not null,
  valor numeric not null check (valor >= 0),
  primary key (serie, fecha)
);

-- Una sola fila: cuándo se consultó al Banco Central por última vez.
create table public.indices_revision (
  id boolean primary key default true check (id),
  revisada_el timestamptz not null default now()
);

alter table public.indices_diarios enable row level security;
alter table public.indices_revision enable row level security;

revoke all on public.indices_diarios, public.indices_revision from anon, authenticated;
grant select on public.indices_diarios to authenticated;
grant select, insert, update, delete on public.indices_diarios, public.indices_revision to service_role;

create policy "los lee cualquier cuenta" on public.indices_diarios for select to authenticated using (true);
create policy "dos pasos" on public.indices_diarios as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));

/** El valor de cada índice en cada día pedido o, si ese día no está, el último anterior. */
create function public.indices_en(p_fechas date[])
returns table (serie text, pedida date, fecha date, valor numeric)
language sql stable security invoker set search_path = ''
as $$
  select s.serie, f.pedida, i.fecha, i.valor
  from unnest(array['cer', 'pasiva55', 'pasiva']) as s (serie)
  cross join (select distinct x as pedida from unnest(p_fechas[1:200]) as x) as f
  cross join lateral (
    select d.fecha, d.valor from public.indices_diarios d
    where d.serie = s.serie and d.fecha <= f.pedida
    order by d.fecha desc limit 1
  ) as i
$$;

revoke all on function public.indices_en(date[]) from public, anon;
grant execute on function public.indices_en(date[]) to authenticated, service_role;
