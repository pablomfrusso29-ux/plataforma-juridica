-- Topes de IA en todos los planes, por mes y por caso.
--
-- Hasta ahora el plan pago no tenía tope: una cuenta sola podía gastar sin
-- límite. Los topes pasan a la tabla limites_ia (se cambian con un update, sin
-- tocar código) y se agrega uno por caso, que cuenta también los pasos que no
-- descuentan del cupo (resúmenes, reparto de respuestas, propuestas).
--
-- Los números del plan pago son una propuesta: falta decidir los planes.
-- El plan «pruebas» es para quien desarrolla y prueba la app.

alter table public.planes_usuario drop constraint planes_usuario_plan_check;
alter table public.planes_usuario add constraint planes_usuario_plan_check check (plan in ('gratuito', 'pago', 'pruebas'));

-- El único plan «pago» cargado hasta hoy es el de quien prueba la app.
update public.planes_usuario set plan = 'pruebas', updated_at = now() where plan = 'pago';

create table public.limites_ia (
  plan text not null check (plan in ('gratuito', 'pago', 'pruebas')),
  -- «caso» son los pedidos a la IA por caso y por mes; el resto, lo que usa la cuenta en el mes.
  grupo text not null check (grupo in ('analisis', 'cedula', 'audio', 'caso')),
  limite numeric not null check (limite >= 0),
  primary key (plan, grupo)
);

insert into public.limites_ia (plan, grupo, limite) values
  ('gratuito', 'analisis', 5), ('gratuito', 'cedula', 10), ('gratuito', 'audio', 60), ('gratuito', 'caso', 30),
  ('pago', 'analisis', 60), ('pago', 'cedula', 100), ('pago', 'audio', 600), ('pago', 'caso', 60),
  ('pruebas', 'analisis', 500), ('pruebas', 'cedula', 500), ('pruebas', 'audio', 3000), ('pruebas', 'caso', 300);

alter table public.limites_ia enable row level security;
create policy "límites: ver" on public.limites_ia for select to authenticated using (true);
revoke all on public.limites_ia from anon, authenticated;
grant select on public.limites_ia to authenticated;
grant select, insert, update, delete on public.limites_ia to service_role;

-- Cada pedido que se acepta, termine bien o mal. Sirve para contar por caso y
-- para frenar a quien repite pedidos que fallan, que también cuestan.
create table public.pedidos_ia (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  consulta_id uuid references public.consultas (id) on delete set null,
  grupo text check (grupo in ('analisis', 'cedula', 'audio')),
  accion text not null,
  created_at timestamptz not null default now()
);
create index pedidos_ia_usuario_idx on public.pedidos_ia (user_id, created_at);
create index pedidos_ia_consulta_idx on public.pedidos_ia (consulta_id, created_at);

alter table public.pedidos_ia enable row level security;
create policy "pedidos propios: ver" on public.pedidos_ia for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.pedidos_ia from anon, authenticated;
grant select on public.pedidos_ia to authenticated;
grant select, insert, update, delete on public.pedidos_ia to service_role;

-- El plan vigente. Al vencer, vuelve al gratuito.
create or replace function public.plan_de(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.plan from public.planes_usuario p
     where p.user_id = p_user_id and (p.hasta is null or p.hasta >= (now() at time zone 'America/Argentina/Buenos_Aires')::date)),
    'gratuito');
$$;

create or replace function public.mi_plan()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.plan_de((select auth.uid()));
$$;

create or replace function public.cupo_de(p_user_id uuid)
returns table (grupo text, usado numeric, limite numeric, queda numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with usos as (
    select case when u.tipo in ('analisis', 'fuentes') then 'analisis' else u.tipo::text end as grupo, sum(u.cantidad) as usado
    from public.uso_ia u
    where u.user_id = p_user_id
      and u.created_at >= date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires'
    group by 1
  )
  select l.grupo, coalesce(us.usado, 0), l.limite, greatest(l.limite - coalesce(us.usado, 0), 0)
  from public.limites_ia l
  left join usos us on us.grupo = l.grupo
  where l.plan = public.plan_de(p_user_id) and l.grupo <> 'caso';
$$;

-- La llaman las funciones del servidor antes de cada pedido a la IA. Devuelve
-- null y anota el pedido, o el mensaje para el abogado si llegó a un tope.
-- p_grupo es null en los pasos que no descuentan del cupo del mes.
create or replace function public.pedir_ia(
  p_user_id uuid,
  p_accion text,
  p_grupo text default null,
  p_consulta_id uuid default null,
  p_problema_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text := public.plan_de(p_user_id);
  v_mes timestamptz := date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';
  v_nombre text := case v_plan when 'pago' then 'del plan pago' when 'pruebas' then 'de la cuenta de pruebas' else 'del plan gratuito' end;
  v_consulta uuid;
  v_limite numeric;
  v_usado numeric;
begin
  -- Dos pedidos a la vez de la misma cuenta se cuentan uno después del otro.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 7));

  -- Solo cuenta para un caso propio o del estudio.
  select c.id into v_consulta
  from public.consultas c
  where c.id = coalesce(p_consulta_id, (select p.consulta_id from public.problemas p where p.id = p_problema_id))
    and c.user_id in (select public.colegas_de(p_user_id));

  if p_grupo is not null then
    select c.limite, c.usado into v_limite, v_usado from public.cupo_de(p_user_id) c where c.grupo = p_grupo;
    if v_usado >= v_limite then
      return format('Llegaste al tope mensual %s (%s %s). Se renueva el primer día del mes.', v_nombre, v_limite,
        case p_grupo when 'analisis' then 'análisis y búsquedas de fuentes' when 'cedula' then 'lecturas de cédulas' else 'minutos de audio' end);
    end if;
    -- Lo usado se anota al terminar. Esto frena los pedidos que fallan o que se mandan todos juntos.
    select count(*) into v_usado from public.pedidos_ia p
    where p.user_id = p_user_id and p.grupo = p_grupo and p.created_at >= v_mes;
    if v_usado >= v_limite * 5 then
      return 'Hiciste demasiados pedidos a la IA este mes. Se renueva el primer día del mes. Si te pasó por un error de la app, avisanos.';
    end if;
  end if;

  if v_consulta is not null then
    select l.limite into v_limite from public.limites_ia l where l.plan = v_plan and l.grupo = 'caso';
    select count(*) into v_usado from public.pedidos_ia p where p.consulta_id = v_consulta and p.created_at >= v_mes;
    if v_usado >= v_limite then
      return format('Este caso llegó al tope mensual de pedidos a la IA (%s). Se renueva el primer día del mes. Podés seguir trabajando sin IA.', v_limite);
    end if;
  end if;

  insert into public.pedidos_ia (user_id, consulta_id, grupo, accion) values (p_user_id, v_consulta, p_grupo, left(p_accion, 60));
  return null;
end;
$$;

revoke execute on function public.plan_de(uuid) from public, anon, authenticated;
revoke execute on function public.pedir_ia(uuid, text, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.plan_de(uuid), public.pedir_ia(uuid, text, text, uuid, uuid) to service_role;
revoke execute on function public.mi_plan() from public, anon;
grant execute on function public.mi_plan() to authenticated;
