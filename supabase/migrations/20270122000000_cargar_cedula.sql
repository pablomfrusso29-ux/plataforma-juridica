-- Lo leído de una cédula queda cargado de una sola vez: el expediente (y, si hace
-- falta, el cliente y el caso), la notificación y su vencimiento. Todo o nada.
-- Corre con los permisos del abogado, así que valen las políticas de cada tabla.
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
    insert into public.expedientes (caso_id, caratula, numero, tipo, organismo, rol_cliente)
    values (
      v_caso,
      p_expediente_nuevo ->> 'caratula',
      p_expediente_nuevo ->> 'numero',
      (p_expediente_nuevo ->> 'tipo')::public.tipo_expediente,
      p_expediente_nuevo ->> 'organismo',
      (p_expediente_nuevo ->> 'rol_cliente')::public.rol_parte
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

revoke execute on function public.cargar_cedula(date, text, text, uuid, jsonb, uuid, jsonb, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.cargar_cedula(date, text, text, uuid, jsonb, uuid, jsonb, uuid, jsonb, jsonb) to authenticated;
