-- La provincia de cada caso. Hasta ahora el análisis con IA suponía siempre
-- Tierra del Fuego. Ahora cada consulta guarda su jurisdicción (los códigos son
-- los de `expedientes.jurisdiccion`): nace con la del expediente del caso o, si
-- no hay, con la del perfil del abogado, y se puede cambiar en la entrevista.
--
-- Va antes que las funciones del servidor y que la app. No borra datos: a las
-- consultas que ya estaban les pone la del expediente o la del perfil.

-- 1. El perfil: solo jurisdicciones conocidas.
alter table public.perfiles
  add constraint perfiles_jurisdiccion_valida
    check (jurisdiccion in ('tdf', 'nacion', 'caba', 'pba', 'cordoba', 'mendoza', 'otra'));

-- La elige el abogado al crear la cuenta. Un valor desconocido no impide crearla.
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, jurisdiccion)
  values (
    new.id,
    new.raw_user_meta_data ->> 'nombre',
    case when new.raw_user_meta_data ->> 'jurisdiccion' in ('tdf', 'nacion', 'caba', 'pba', 'cordoba', 'mendoza', 'otra')
      then new.raw_user_meta_data ->> 'jurisdiccion' else 'tdf' end
  );
  return new;
end;
$$;
revoke execute on function public.crear_perfil() from public, anon, authenticated;

-- 2. La consulta.
alter table public.consultas
  add column jurisdiccion text
    constraint consultas_jurisdiccion_valida
      check (jurisdiccion in ('tdf', 'nacion', 'caba', 'pba', 'cordoba', 'mendoza', 'otra'));

create function public.jurisdiccion_inicial(p_user_id uuid, p_caso_id uuid)
returns text
language sql
stable security definer
set search_path = ''
as $$
  select coalesce(
    (select e.jurisdiccion from public.expedientes e where e.caso_id = p_caso_id order by e.created_at desc, e.id limit 1),
    (select f.jurisdiccion from public.perfiles f where f.id = p_user_id),
    'tdf')
$$;

-- Sin mover `updated_at`: no es un cambio del abogado.
alter table public.consultas disable trigger user;
update public.consultas c set jurisdiccion = public.jurisdiccion_inicial(c.user_id, c.caso_id);
alter table public.consultas enable trigger user;
alter table public.consultas alter column jurisdiccion set not null;

create function public.poner_jurisdiccion_de_la_consulta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.jurisdiccion := coalesce(new.jurisdiccion, public.jurisdiccion_inicial(new.user_id, new.caso_id));
  return new;
end;
$$;
create trigger consultas_jurisdiccion
  before insert on public.consultas
  for each row execute function public.poner_jurisdiccion_de_la_consulta();

grant insert (jurisdiccion), update (jurisdiccion) on public.consultas to authenticated;

-- 3. La que usa la IA: manda la del expediente, que es donde tramita el caso.
create function public.jurisdiccion_de_la_consulta(p_consulta_id uuid)
returns text
language sql
stable security definer
set search_path = ''
as $$
  select coalesce(
    (select e.jurisdiccion from public.expedientes e where e.caso_id = c.caso_id order by e.created_at desc, e.id limit 1),
    c.jurisdiccion)
    from public.consultas c
   where c.id = p_consulta_id
$$;

create function public.jurisdiccion_del_problema(p_problema_id uuid)
returns text
language sql
stable security definer
set search_path = ''
as $$
  select coalesce(
    (select e.jurisdiccion from public.expedientes e where e.caso_id = p.caso_id order by e.created_at desc, e.id limit 1),
    public.jurisdiccion_de_la_consulta(p.consulta_id),
    (select f.jurisdiccion from public.perfiles f where f.id = p.user_id),
    'tdf')
    from public.problemas p
   where p.id = p_problema_id
$$;

revoke execute on function public.jurisdiccion_inicial(uuid, uuid), public.poner_jurisdiccion_de_la_consulta(),
  public.jurisdiccion_de_la_consulta(uuid), public.jurisdiccion_del_problema(uuid) from public, anon, authenticated;
grant execute on function public.jurisdiccion_de_la_consulta(uuid), public.jurisdiccion_del_problema(uuid) to service_role;

-- 4. Las fuentes que se proponen: las de todos los expedientes del caso o, sin
-- expediente, las de la consulta. En la Ciudad de Buenos Aires lo civil y
-- comercial tramita ante la justicia nacional: su código procesal no es ajeno.
create or replace function public.ambitos_ajenos(p_problema_id uuid)
returns text[]
language sql
stable security definer
set search_path = ''
as $$
  with del_caso as (
    select e.jurisdiccion
      from public.problemas p
      left join public.consultas c on c.id = p.consulta_id
      join public.expedientes e on e.caso_id = coalesce(p.caso_id, c.caso_id)
     where p.id = p_problema_id
  ),
  propias as (
    select jurisdiccion from del_caso
    union all
    select coalesce(public.jurisdiccion_del_problema(p_problema_id), 'tdf')
     where not exists (select 1 from del_caso)
  ),
  con_nacion as (
    select jurisdiccion from propias
    union all
    select 'nacion' from propias where jurisdiccion = 'caba'
  )
  select array(
    select a.ambito
      from (values ('tdf', 'Tierra del Fuego'), ('mendoza', 'Mendoza'), ('cordoba', 'Córdoba'),
                   ('pba', 'Provincia de Buenos Aires'), ('caba', 'Ciudad de Buenos Aires'),
                   ('nacion', 'Justicia nacional y federal')) a (codigo, ambito)
     where a.codigo not in (select jurisdiccion from con_nacion)
  )
$$;

-- 5. El expediente que nace de una cédula lleva su jurisdicción. Es la función de
-- 20270122000000_cargar_cedula.sql con esa columna más.
create or replace function public.cargar_cedula(
  p_fecha date,
  p_titulo text,
  p_descripcion text default null,
  -- Destino: un expediente que ya está, o uno nuevo en un caso que ya está, o todo nuevo.
  p_expediente uuid default null,
  p_expediente_nuevo jsonb default null,
  p_caso uuid default null,
  p_caso_nuevo jsonb default null,
  p_cliente uuid default null,
  p_cliente_nuevo jsonb default null,
  -- Nulo si la cédula no abre un plazo.
  p_vencimiento jsonb default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cliente uuid := p_cliente;
  v_caso uuid := p_caso;
  v_expediente uuid := p_expediente;
  v_movimiento uuid;
begin
  if p_fecha is null then
    raise exception 'Falta la fecha de notificación.';
  end if;

  if v_expediente is not null then
    -- El bloqueo evita que dos toques seguidos anoten la cédula dos veces.
    select e.caso_id into v_caso from public.expedientes e where e.id = v_expediente for update;
    if v_caso is null then
      raise exception 'El expediente no existe o no tenés acceso.';
    end if;
    if exists (
      select 1 from public.movimientos m
      where m.expediente_id = v_expediente and m.tipo = 'cedula' and m.fecha = p_fecha and m.titulo = p_titulo
    ) then
      raise exception 'Esta cédula ya está anotada en el expediente.';
    end if;
  else
    if v_caso is null then
      if v_cliente is null then
        insert into public.clientes (nombre, tipo)
        values (p_cliente_nuevo ->> 'nombre', coalesce(p_cliente_nuevo ->> 'tipo', 'persona')::public.tipo_cliente)
        returning id into v_cliente;
      end if;
      insert into public.casos (cliente_id, titulo, contraparte, etapa)
      values (v_cliente, p_caso_nuevo ->> 'titulo', p_caso_nuevo ->> 'contraparte', 'tramite')
      returning id into v_caso;
    end if;
    insert into public.expedientes (caso_id, caratula, numero, tipo, organismo, rol_cliente, jurisdiccion)
    values (
      v_caso,
      p_expediente_nuevo ->> 'caratula',
      p_expediente_nuevo ->> 'numero',
      (p_expediente_nuevo ->> 'tipo')::public.tipo_expediente,
      p_expediente_nuevo ->> 'organismo',
      (p_expediente_nuevo ->> 'rol_cliente')::public.rol_parte,
      -- La del cálculo de la cédula o, si no viene, la del perfil.
      coalesce(p_expediente_nuevo ->> 'jurisdiccion', (select f.jurisdiccion from public.perfiles f where f.id = auth.uid()), 'tdf')
    )
    returning id into v_expediente;
    -- Igual que al crear el expediente a mano: sin tipo, el caso pasa a juicio o trámite.
    update public.casos set etapa = 'tramite'
    where id = v_caso and tipo is null and etapa in ('consulta', 'intimacion', 'negociacion', 'mediacion');
  end if;

  insert into public.movimientos (expediente_id, fecha, tipo, titulo, descripcion)
  values (v_expediente, p_fecha, 'cedula', p_titulo, p_descripcion)
  returning id into v_movimiento;
  update public.expedientes set updated_at = now() where id = v_expediente;

  if p_vencimiento is not null then
    insert into public.vencimientos
      (caso_id, expediente_id, movimiento_id, titulo, fecha, origen, plazo_dias, tipo_dias, norma)
    values (
      v_caso, v_expediente, v_movimiento, p_vencimiento ->> 'titulo', (p_vencimiento ->> 'fecha')::date,
      'calculado', (p_vencimiento ->> 'plazo_dias')::integer, p_vencimiento ->> 'tipo_dias', p_vencimiento ->> 'norma'
    );
  end if;

  select c.cliente_id into v_cliente from public.casos c where c.id = v_caso;
  return jsonb_build_object('cliente_id', v_cliente, 'caso_id', v_caso, 'expediente_id', v_expediente);
end;
$$;

notify pgrst, 'reload schema';
