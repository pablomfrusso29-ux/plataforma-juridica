-- El seguimiento de cada vencimiento: cuándo se pidió, cuántas veces se reiteró
-- y cuándo se cumplió. «Próximo paso» (expedientes.paso) es uno solo por juicio;
-- esto es la historia de cada plazo. Si está cumplido lo sigue diciendo
-- vencimientos.cumplido: acá queda la fecha en que cambió.
-- Tabla nueva: no cambia nada de lo ya cargado.

create table public.vencimiento_seguimiento (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vencimiento_id uuid not null references public.vencimientos (id) on delete cascade,
  -- 'pendiente': se había dado por cumplido y se volvió atrás.
  estado text not null check (estado in ('pedido', 'reiterado', 'parcial', 'cumplido', 'pendiente')),
  fecha date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  -- A quién o cómo, escrito por el abogado.
  detalle text check (char_length(detalle) between 1 and 300),
  created_at timestamptz not null default now()
);

create index vencimiento_seguimiento_idx on public.vencimiento_seguimiento (vencimiento_id, fecha);

alter table public.vencimiento_seguimiento enable row level security;

create policy "seguimiento del estudio" on public.vencimiento_seguimiento for all to authenticated
  using (user_id in (select public.mis_colegas()))
  with check (
    user_id in (select public.mis_colegas())
    -- Bajo la política de vencimientos: solo los que ve quien escribe.
    and exists (select 1 from public.vencimientos v where v.id = vencimiento_id)
  );

create policy "dos pasos" on public.vencimiento_seguimiento as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));

revoke all on public.vencimiento_seguimiento from anon;
grant select, insert, update, delete on public.vencimiento_seguimiento to authenticated;

-- «Cumplido» se marca desde varias pantallas: se anota acá, una sola vez.
create or replace function public.anotar_cumplido()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.vencimiento_seguimiento (user_id, vencimiento_id, estado)
  values (coalesce(auth.uid(), new.user_id), new.id, case when new.cumplido then 'cumplido' else 'pendiente' end);
  return null;
end;
$$;

revoke execute on function public.anotar_cumplido() from public, anon;

create trigger vencimientos_anotar_cumplido
  after update of cumplido on public.vencimientos
  for each row when (old.cumplido is distinct from new.cumplido)
  execute function public.anotar_cumplido();
