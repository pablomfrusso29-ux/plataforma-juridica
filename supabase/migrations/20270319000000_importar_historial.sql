-- Importar, junto con las causas o sobre las que ya están, su historial: los
-- movimientos, las fechas programadas y el enlace al portal. Es una sola
-- importación, todo o nada, con el mismo «Deshacer».

alter table public.importaciones
  add column movimientos integer not null default 0,
  add column vencimientos integer not null default 0,
  -- Los enlaces que se guardaron, para poder sacarlos: [{ expediente, enlace }]
  add column enlaces jsonb not null default '[]';

alter table public.movimientos add column importacion_id uuid references public.importaciones (id) on delete set null;
alter table public.vencimientos add column importacion_id uuid references public.importaciones (id) on delete set null;
create index movimientos_importacion_idx on public.movimientos (importacion_id) where importacion_id is not null;
create index vencimientos_importacion_idx on public.vencimientos (importacion_id) where importacion_id is not null;

-- Igual que antes; ahora la app puede ponerle el id al expediente, así el
-- historial que viene en el mismo pedido sabe de qué causa es.
create or replace function public.importar_causas(p_id uuid, p_archivo text, p_clientes jsonb, p_causas jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c jsonb;
  e jsonb;
  v_ids jsonb := '{}';
  v_cliente uuid;
  v_caso uuid;
  v_expediente uuid;
  v_nuevos integer := 0;
begin
  if (select auth.uid()) is null or not public.sesion_completa() then
    raise exception 'Hace falta iniciar sesión.';
  end if;
  if jsonb_array_length(p_causas) not between 1 and 1000 then
    raise exception 'Se pueden importar entre 1 y 1.000 causas por vez.';
  end if;
  insert into public.importaciones (id, archivo) values (p_id, p_archivo) on conflict (id) do nothing;
  -- Ya se había cargado: el primer pedido llegó y se perdió la respuesta.
  if not found then return; end if;

  for c in select * from jsonb_array_elements(p_clientes) loop
    v_cliente := (c ->> 'id')::uuid;
    if v_cliente is null then
      insert into public.clientes (nombre, tipo, documento, telefono, email, importacion_id)
      values (c ->> 'nombre', (c ->> 'tipo')::public.tipo_cliente, c ->> 'documento', c ->> 'telefono', c ->> 'email', p_id)
      returning id into v_cliente;
      v_nuevos := v_nuevos + 1;
    elsif not public.es_mi_cliente(v_cliente) then
      raise exception 'Uno de los clientes ya no está o no tenés acceso. Volvé a elegir la planilla.';
    end if;
    v_ids := v_ids || jsonb_build_object(c ->> 'clave', v_cliente);
  end loop;

  for c in select * from jsonb_array_elements(p_causas) loop
    insert into public.casos (cliente_id, titulo, materia, contraparte, etapa, fecha_inicio, importacion_id)
    values (
      (v_ids ->> (c ->> 'cliente'))::uuid, c ->> 'titulo', c ->> 'materia', c ->> 'contraparte',
      (c ->> 'etapa')::public.etapa_caso, coalesce((c ->> 'fecha_inicio')::date, current_date), p_id
    )
    returning id into v_caso;

    v_expediente := null;
    e := nullif(c -> 'expediente', 'null'::jsonb);
    if e is not null then
      insert into public.expedientes (
        id, caso_id, caratula, numero, tipo, organismo, fuero, jurisdiccion, rol_cliente, tipo_proceso, estado,
        fecha_inicio, paso, paso_estado, importacion_id
      )
      values (
        coalesce((e ->> 'id')::uuid, gen_random_uuid()), v_caso, e ->> 'caratula', e ->> 'numero', (e ->> 'tipo')::public.tipo_expediente, e ->> 'organismo', e ->> 'fuero',
        e ->> 'jurisdiccion', (e ->> 'rol_cliente')::public.rol_parte, e ->> 'tipo_proceso',
        (e ->> 'estado')::public.estado_expediente, (c ->> 'fecha_inicio')::date,
        e ->> 'paso', case when e ->> 'paso' is not null then 'analisis' end, p_id
      )
      returning id into v_expediente;
    end if;

    e := nullif(c -> 'movimiento', 'null'::jsonb);
    if e is not null and v_expediente is not null then
      insert into public.movimientos (expediente_id, fecha, tipo, titulo, impulsa)
      values (v_expediente, (e ->> 'fecha')::date, 'otro', e ->> 'titulo', (e ->> 'impulsa')::boolean);
    end if;

    -- Siempre como cargado a mano: la app no da por bueno un plazo ajeno.
    e := nullif(c -> 'vencimiento', 'null'::jsonb);
    if e is not null then
      insert into public.vencimientos (caso_id, expediente_id, titulo, fecha, origen)
      values (v_caso, v_expediente, e ->> 'titulo', (e ->> 'fecha')::date, 'manual');
    end if;

    if c ->> 'nota' is not null then
      insert into public.notas (caso_id, texto) values (v_caso, c ->> 'nota');
    end if;
  end loop;

  update public.importaciones set clientes = v_nuevos, casos = jsonb_array_length(p_causas) where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Todo o nada. Corre con permisos del dueño por la misma razón que
-- importar_causas; lo que viene de afuera son los expedientes, y se controlan.
--   p_clientes y p_causas: como en importar_causas, con expediente.id. Pueden venir vacíos.
--   p_movimientos: [{ expediente, fecha | null, tipo, titulo, descripcion | null, impulsa | null,
--                     vencimiento: { titulo, fecha } | null }]
--     Sin `fecha` entra solo el vencimiento.
--   p_enlaces: [{ expediente, enlace }]
-- ---------------------------------------------------------------------------
create or replace function public.importar_planilla(p_id uuid, p_archivo text, p_clientes jsonb, p_causas jsonb, p_movimientos jsonb, p_enlaces jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_movimientos integer;
  v_vencimientos integer;
  v_enlaces jsonb;
begin
  if (select auth.uid()) is null or not public.sesion_completa() then
    raise exception 'Hace falta iniciar sesión.';
  end if;
  if jsonb_array_length(p_movimientos) > 5000 or jsonb_array_length(p_enlaces) > 5000 then
    raise exception 'Se pueden importar hasta 5.000 movimientos por vez.';
  end if;
  if jsonb_array_length(p_causas) + jsonb_array_length(p_movimientos) + jsonb_array_length(p_enlaces) = 0 then
    raise exception 'No hay nada para importar.';
  end if;
  -- Ya se había cargado: el primer pedido llegó y se perdió la respuesta.
  if exists (select 1 from public.importaciones i where i.id = p_id) then return; end if;
  if jsonb_array_length(p_causas) > 0 then
    perform public.importar_causas(p_id, p_archivo, p_clientes, p_causas);
  else
    insert into public.importaciones (id, archivo) values (p_id, p_archivo);
  end if;

  if exists (
    select 1 from (
      select x ->> 'expediente' as id from jsonb_array_elements(p_movimientos) x
      union
      select x ->> 'expediente' from jsonb_array_elements(p_enlaces) x
    ) t where public.es_mi_expediente(t.id::uuid) is not true
  ) then
    raise exception 'Una de las causas ya no está o no tenés acceso. Volvé a elegir la planilla.';
  end if;

  with f as materialized (
    select gen_random_uuid() as id, x.*
    from jsonb_to_recordset(p_movimientos) as x(expediente uuid, fecha date, tipo public.tipo_movimiento, titulo text, descripcion text, impulsa boolean, vencimiento jsonb)
  ), m as (
    -- `impulsa` viene solo si la planilla lo dice; si no, lo confirma el abogado, y hasta entonces no mueve la caducidad.
    insert into public.movimientos (id, expediente_id, fecha, tipo, titulo, descripcion, impulsa, importacion_id)
    select f.id, f.expediente, f.fecha, f.tipo, f.titulo, f.descripcion, f.impulsa, p_id from f where f.fecha is not null
    returning 1
  ), v as (
    -- Siempre como cargado a mano: la app no da por bueno un plazo ajeno.
    insert into public.vencimientos (caso_id, expediente_id, movimiento_id, titulo, fecha, origen, importacion_id)
    select e.caso_id, f.expediente, case when f.fecha is not null then f.id end,
      f.vencimiento ->> 'titulo', (f.vencimiento ->> 'fecha')::date, 'manual', p_id
    from f join public.expedientes e on e.id = f.expediente
    where jsonb_typeof(f.vencimiento) = 'object'
    returning 1
  )
  select (select count(*) from m), (select count(*) from v) into v_movimientos, v_vencimientos;

  -- Nunca pisa un enlace que ya está.
  with u as (
    update public.expedientes e set
      enlace_kayen = case when e.jurisdiccion = 'tdf' then x.enlace else e.enlace_kayen end,
      enlace_portal = case when e.jurisdiccion = 'tdf' then e.enlace_portal else x.enlace end
    from (select distinct on (y.expediente) y.expediente, y.enlace
          from jsonb_to_recordset(p_enlaces) as y(expediente uuid, enlace text)) x
    where e.id = x.expediente and x.enlace is not null and e.enlace_kayen is null and e.enlace_portal is null
    returning e.id, x.enlace
  )
  select coalesce(jsonb_agg(jsonb_build_object('expediente', u.id, 'enlace', u.enlace)), '[]') into v_enlaces from u;

  update public.importaciones set movimientos = v_movimientos, vencimientos = v_vencimientos, enlaces = v_enlaces where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Deshacer: igual que antes para las causas, y ahora también el historial.
-- Devuelve cuánto quedó porque ya se había trabajado: los casos, más los
-- movimientos y vencimientos sumados a causas que ya estaban.
-- ---------------------------------------------------------------------------
create or replace function public.deshacer_importacion(p_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_creada timestamptz;
  v_enlaces jsonb;
  v_ids uuid[];
  v_casos uuid[];
  v_expedientes uuid[];
  v_clientes uuid[];
  v_quedan integer;
begin
  if v_yo is null or not public.sesion_completa() then
    raise exception 'Hace falta iniciar sesión.';
  end if;
  select i.created_at, i.enlaces into v_creada, v_enlaces from public.importaciones i
  where i.id = p_id and i.user_id = v_yo and i.deshecha_el is null for update;
  if not found then
    raise exception 'Esa importación no existe o ya se deshizo.';
  end if;

  -- Bloqueadas, para que nadie cargue algo entre el control y el borrado.
  perform 1 from public.casos k where k.importacion_id = p_id for update;
  perform 1 from public.expedientes e where e.importacion_id = p_id for update;
  perform 1 from public.movimientos m where m.importacion_id = p_id for update;
  perform 1 from public.vencimientos v where v.importacion_id = p_id for update;

  -- Las causas.
  select coalesce(array_agg(k.id), '{}') into v_casos from public.casos k
  where k.importacion_id = p_id and k.user_id = v_yo and k.updated_at = v_creada;
  select coalesce(array_agg(e.id), '{}') into v_expedientes from public.expedientes e where e.caso_id = any (v_casos);

  delete from public.casos k
  where k.id = any (v_casos)
    and k.id not in (select public.con_trabajo('public.casos', v_casos, v_creada))
    and k.id not in (
      select e.caso_id from public.expedientes e
      where e.id in (select public.con_trabajo('public.expedientes', v_expedientes, v_creada))
    );

  select coalesce(array_agg(c.id), '{}') into v_clientes from public.clientes c
  where c.importacion_id = p_id and c.user_id = v_yo and c.updated_at = v_creada;
  delete from public.clientes c
  where c.id = any (v_clientes) and c.id not in (select public.con_trabajo('public.clientes', v_clientes, null));

  -- El historial que se sumó a causas que ya estaban. Un caso importado que se
  -- queda, se queda entero. Primero los vencimientos, que cuelgan de los movimientos.
  select coalesce(array_agg(e.id), '{}') into v_expedientes from public.expedientes e where e.importacion_id = p_id;
  select coalesce(array_agg(v.id), '{}') into v_ids from public.vencimientos v
  where v.importacion_id = p_id and v.user_id = v_yo and v.updated_at = v_creada and v.expediente_id <> all (v_expedientes);
  delete from public.vencimientos v
  where v.id = any (v_ids) and v.id not in (select public.con_trabajo('public.vencimientos', v_ids, v_creada));

  select coalesce(array_agg(m.id), '{}') into v_ids from public.movimientos m
  where m.importacion_id = p_id and m.user_id = v_yo and m.updated_at = v_creada and m.expediente_id <> all (v_expedientes);
  delete from public.movimientos m
  where m.id = any (v_ids) and m.id not in (select public.con_trabajo('public.movimientos', v_ids, null));

  -- El enlace se saca solo si sigue siendo el que se importó.
  update public.expedientes e set
    enlace_kayen = nullif(e.enlace_kayen, x.enlace),
    enlace_portal = nullif(e.enlace_portal, x.enlace)
  from jsonb_to_recordset(v_enlaces) as x(expediente uuid, enlace text)
  where e.id = x.expediente and e.id <> all (v_expedientes) and public.es_mi_expediente(e.id) and (e.enlace_kayen = x.enlace or e.enlace_portal = x.enlace);

  select (select count(*) from public.casos k where k.importacion_id = p_id)
    + (select count(*) from public.movimientos m where m.importacion_id = p_id and m.expediente_id <> all (v_expedientes))
    + (select count(*) from public.vencimientos v where v.importacion_id = p_id and v.expediente_id <> all (v_expedientes))
  into v_quedan;
  update public.importaciones set deshecha_el = now(), quedaron = v_quedan where id = p_id;
  return v_quedan;
end;
$$;

revoke execute on function public.importar_planilla(uuid, text, jsonb, jsonb, jsonb, jsonb), public.deshacer_importacion(uuid) from public, anon, authenticated;
grant execute on function public.importar_planilla(uuid, text, jsonb, jsonb, jsonb, jsonb), public.deshacer_importacion(uuid) to authenticated;
