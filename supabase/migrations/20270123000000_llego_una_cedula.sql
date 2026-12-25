-- «Llegó una cédula»: además de lo que hace cargar_cedula (expediente y
-- notificación), agenda todos los vencimientos y las tareas. Todo o nada.
-- Corre con los permisos del abogado, así que valen las políticas de cada tabla.
create or replace function public.agendar_cedula(
  p_fecha date,
  p_titulo text,
  p_descripcion text default null,
  p_expediente uuid default null,
  p_expediente_nuevo jsonb default null,
  p_caso uuid default null,
  p_caso_nuevo jsonb default null,
  p_cliente uuid default null,
  p_cliente_nuevo jsonb default null,
  -- [{titulo, fecha, plazo_dias, tipo_dias, norma}]; sin plazo_dias, la fecha la fijó la cédula (audiencias).
  p_vencimientos jsonb default '[]'::jsonb,
  -- [{titulo, fecha}]
  p_tareas jsonb default '[]'::jsonb,
  -- Lo que eligió el abogado, para no volver a preguntárselo. Solo completa: no pisa lo cargado.
  p_fuero text default null,
  p_tipo_proceso text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_destino jsonb;
  v_caso uuid;
  v_expediente uuid;
  v_movimiento uuid;
begin
  v_destino := public.cargar_cedula(
    p_fecha => p_fecha,
    p_titulo => p_titulo,
    p_descripcion => p_descripcion,
    p_expediente => p_expediente,
    p_expediente_nuevo => p_expediente_nuevo,
    p_caso => p_caso,
    p_caso_nuevo => p_caso_nuevo,
    p_cliente => p_cliente,
    p_cliente_nuevo => p_cliente_nuevo
  );
  v_caso := (v_destino ->> 'caso_id')::uuid;
  v_expediente := (v_destino ->> 'expediente_id')::uuid;

  -- cargar_cedula no deja dos iguales, así que es la que se acaba de anotar.
  select m.id into strict v_movimiento
  from public.movimientos m
  where m.expediente_id = v_expediente and m.tipo = 'cedula' and m.fecha = p_fecha and m.titulo = p_titulo;

  update public.expedientes e
  set fuero = coalesce(e.fuero, p_fuero), tipo_proceso = coalesce(e.tipo_proceso, p_tipo_proceso)
  where e.id = v_expediente
    and ((e.fuero is null and p_fuero is not null) or (e.tipo_proceso is null and p_tipo_proceso is not null));

  insert into public.vencimientos
    (caso_id, expediente_id, movimiento_id, titulo, fecha, origen, plazo_dias, tipo_dias, norma)
  select v_caso, v_expediente, v_movimiento, v.titulo, v.fecha,
    case when v.plazo_dias is null then 'manual' else 'calculado' end, v.plazo_dias, v.tipo_dias, v.norma
  from jsonb_to_recordset(coalesce(p_vencimientos, '[]'::jsonb))
    as v (titulo text, fecha date, plazo_dias integer, tipo_dias text, norma text);

  insert into public.tareas (caso_id, titulo, fecha)
  select v_caso, t.titulo, t.fecha
  from jsonb_to_recordset(coalesce(p_tareas, '[]'::jsonb)) as t (titulo text, fecha date);

  return v_destino;
end;
$$;

revoke execute on function public.agendar_cedula(date, text, text, uuid, jsonb, uuid, jsonb, uuid, jsonb, jsonb, jsonb, text, text) from public, anon;
grant execute on function public.agendar_cedula(date, text, text, uuid, jsonb, uuid, jsonb, uuid, jsonb, jsonb, jsonb, text, text) to authenticated;
