-- «Marcar como presentado» en los escritos y el vencimiento que se agenda solo
-- al aceptar un problema.
--
-- Al presentar un escrito quedan, en una sola operación: la fecha en el
-- escrito, el movimiento «Escrito propio» en el expediente con su constancia, y
-- como cumplidos los vencimientos y las tareas que eligió el abogado.

alter table public.problema_escritos
  add column if not exists presentado_el date,
  -- Movimiento del expediente; null si se presentó sin expediente cargado.
  add column if not exists presentado_en uuid references public.movimientos (id) on delete set null;
grant update (presentado_el, presentado_en) on public.problema_escritos to authenticated;

alter table public.escritos
  add column if not exists presentado_el date,
  add column if not exists presentado_en uuid references public.movimientos (id) on delete set null;

-- Cuándo se agendó el plazo del problema en su caso. Evita repetirlo, y que
-- vuelva a aparecer si el abogado lo borró.
alter table public.problemas add column if not exists plazo_agendado_at timestamptz;
grant update (plazo_agendado_at) on public.problemas to authenticated;
-- A los casos que ya estaban en marcha no se les agrega nada.
update public.problemas set plazo_agendado_at = now() where estado = 'aceptado' and tablero_estado = 'listo';

-- Agenda el plazo del problema una sola vez. Sin fecha, solo deja anotado que
-- ya estaba agendado. Devuelve si agregó un vencimiento.
create or replace function public.agendar_plazo_problema(
  p_problema_id uuid,
  p_titulo text default null,
  p_fecha date default null,
  p_plazo_dias integer default null,
  p_tipo_dias text default null,
  p_norma text default null
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_caso uuid;
begin
  update public.problemas set plazo_agendado_at = now()
  where id = p_problema_id and estado = 'aceptado' and caso_id is not null and plazo_agendado_at is null
  returning caso_id into v_caso;
  if v_caso is null or p_fecha is null then
    return false;
  end if;
  insert into public.vencimientos (caso_id, titulo, fecha, origen, plazo_dias, tipo_dias, norma)
  values (v_caso, p_titulo, p_fecha, case when p_norma is null then 'manual' else 'calculado' end, p_plazo_dias, p_tipo_dias, p_norma);
  return true;
end;
$$;

-- Marca como presentado un proyecto del tablero (p_proyecto) o un escrito hecho
-- con un modelo (p_escrito). El archivo de la constancia ya está subido.
-- Devuelve el movimiento, o null si no hay expediente.
create or replace function public.presentar_escrito(
  p_fecha date,
  p_proyecto uuid default null,
  p_escrito uuid default null,
  p_expediente uuid default null,
  p_impulsa boolean default null,
  p_adjunto jsonb default null,
  p_vencimientos uuid[] default '{}',
  p_tareas uuid[] default '{}'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_caso uuid;
  v_titulo text;
  v_presentado date;
  v_movimiento uuid;
begin
  if p_fecha is null then
    raise exception 'Falta la fecha de presentación.';
  end if;
  if p_proyecto is not null then
    select p.caso_id, e.titulo, e.presentado_el into v_caso, v_titulo, v_presentado
    from public.problema_escritos e join public.problemas p on p.id = e.problema_id
    where e.id = p_proyecto for update of e;
  else
    select e.caso_id, e.titulo, e.presentado_el into v_caso, v_titulo, v_presentado
    from public.escritos e where e.id = p_escrito for update;
  end if;
  if not found then
    raise exception 'El escrito no existe.';
  end if;
  if v_caso is null then
    raise exception 'Primero aceptá el problema para abrir el caso.';
  end if;
  if v_presentado is not null then
    raise exception 'El escrito ya está marcado como presentado.';
  end if;
  if not public.expediente_del_caso(p_expediente, v_caso) then
    raise exception 'El expediente no es de este caso.';
  end if;

  if p_expediente is not null then
    insert into public.movimientos (expediente_id, fecha, tipo, titulo, impulsa)
    values (p_expediente, p_fecha, 'escrito_propio', v_titulo, p_impulsa)
    returning id into v_movimiento;
    if p_adjunto is not null then
      insert into public.adjuntos (expediente_id, movimiento_id, storage_path, nombre, mime, tamano_bytes)
      values (p_expediente, v_movimiento, p_adjunto ->> 'storage_path', p_adjunto ->> 'nombre',
              p_adjunto ->> 'mime', (p_adjunto ->> 'tamano_bytes')::bigint);
    end if;
    -- Que el expediente suba en la lista de «recientes».
    update public.expedientes set updated_at = now() where id = p_expediente;
  end if;

  if p_proyecto is not null then
    update public.problema_escritos set presentado_el = p_fecha, presentado_en = v_movimiento where id = p_proyecto;
  else
    update public.escritos set presentado_el = p_fecha, presentado_en = v_movimiento where id = p_escrito;
  end if;
  update public.vencimientos set cumplido = true where id = any (p_vencimientos) and caso_id = v_caso;
  update public.tareas set hecha = true where id = any (p_tareas) and caso_id = v_caso;
  return v_movimiento;
end;
$$;

revoke execute on function public.agendar_plazo_problema(uuid, text, date, integer, text, text) from public, anon;
revoke execute on function public.presentar_escrito(date, uuid, uuid, uuid, boolean, jsonb, uuid[], uuid[]) from public, anon;
grant execute on function public.agendar_plazo_problema(uuid, text, date, integer, text, text) to authenticated;
grant execute on function public.presentar_escrito(date, uuid, uuid, uuid, boolean, jsonb, uuid[], uuid[]) to authenticated;
