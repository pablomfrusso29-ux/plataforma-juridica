-- Cupos y costo de IA.
--
-- Cada llamada a la IA o a la transcripción deja una fila en uso_ia con los
-- tokens o minutos usados, para conocer el costo real. El plan gratuito tiene
-- un cupo mensual (decisión de Pablo del 21/12/2026): 5 análisis o búsquedas
-- de fuentes, 10 cédulas y 60 minutos de audio. El plan pago no tiene cupo.
-- Solo las funciones del servidor (rol de servicio) registran uso y cambian
-- planes; cada abogado ve su propio uso y su plan.

create type public.tipo_uso_ia as enum ('analisis', 'fuentes', 'resumen', 'cedula', 'audio');

create table public.uso_ia (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  tipo public.tipo_uso_ia not null,
  -- Minutos para audio; 1 para el resto.
  cantidad numeric not null default 1 check (cantidad >= 0),
  modelo text,
  tokens_entrada integer,
  tokens_salida integer,
  busquedas_web integer,
  created_at timestamptz not null default now()
);

create index uso_ia_usuario_fecha_idx on public.uso_ia (user_id, created_at);

create table public.planes_usuario (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'gratuito' check (plan in ('gratuito', 'pago')),
  hasta date,
  updated_at timestamptz not null default now()
);

alter table public.uso_ia enable row level security;
alter table public.planes_usuario enable row level security;

create policy "uso propio: ver" on public.uso_ia
  for select to authenticated using (user_id = (select auth.uid()));
create policy "plan propio: ver" on public.planes_usuario
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.uso_ia, public.planes_usuario to authenticated;
grant select, insert, update, delete on public.uso_ia, public.planes_usuario to service_role;
grant usage on sequence public.uso_ia_id_seq to service_role;

-- Cupo del mes para un usuario: lo usado, el límite (null = sin límite) y lo
-- que queda, por grupo. El mes es el calendario de Argentina.
create or replace function public.cupo_de(p_user_id uuid)
returns table (grupo text, usado numeric, limite numeric, queda numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with plan as (
    select coalesce(
      (select p.plan from public.planes_usuario p
       where p.user_id = p_user_id and (p.hasta is null or p.hasta >= (now() at time zone 'America/Argentina/Buenos_Aires')::date)),
      'gratuito') as plan
  ),
  limites (grupo, limite) as (
    values ('analisis', 5::numeric), ('cedula', 10::numeric), ('audio', 60::numeric)
  ),
  usos as (
    select case when u.tipo in ('analisis', 'fuentes') then 'analisis' else u.tipo::text end as grupo, sum(u.cantidad) as usado
    from public.uso_ia u
    where u.user_id = p_user_id
      and u.created_at >= date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires'
    group by 1
  )
  select l.grupo,
         coalesce(us.usado, 0),
         case when (select plan from plan) = 'pago' then null else l.limite end,
         case when (select plan from plan) = 'pago' then null else greatest(l.limite - coalesce(us.usado, 0), 0) end
  from limites l left join usos us on us.grupo = l.grupo;
$$;

-- Para la pantalla Cuenta: el cupo propio.
create or replace function public.mi_cupo()
returns table (grupo text, usado numeric, limite numeric, queda numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.cupo_de((select auth.uid()));
$$;

revoke execute on function public.cupo_de(uuid) from public, anon, authenticated;
grant execute on function public.cupo_de(uuid) to service_role;
revoke execute on function public.mi_cupo() from public, anon;
grant execute on function public.mi_cupo() to authenticated;
