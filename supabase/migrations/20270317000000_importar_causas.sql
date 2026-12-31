-- Importar las causas de un estudio desde una planilla. La planilla se lee en el
-- dispositivo y no se guarda; acá llega solo lo que el abogado confirmó.
-- Cada importación queda anotada para poder deshacerla.

create table public.importaciones (
  -- Lo pone la app: si el pedido llega dos veces, no carga dos veces.
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  archivo text not null check (char_length(archivo) between 1 and 200),
  clientes integer not null default 0,
  casos integer not null default 0,
  deshecha_el timestamptz,
  -- Al deshacer, los casos que quedaron porque ya se habían trabajado.
  quedaron integer,
  created_at timestamptz not null default now()
);

create index importaciones_user_idx on public.importaciones (user_id, created_at desc);

alter table public.importaciones enable row level security;

create policy "importaciones propias" on public.importaciones
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "dos pasos" on public.importaciones as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));

revoke all on public.importaciones from anon, authenticated;
grant select on public.importaciones to authenticated;
-- La escriben solo importar_causas y deshacer_importacion.

alter table public.clientes add column importacion_id uuid references public.importaciones (id) on delete set null;
alter table public.casos add column importacion_id uuid references public.importaciones (id) on delete set null;
-- En un expediente importado la caducidad no se cuenta desde la fecha de inicio:
-- hace falta que alguien confirme el último impulso (src/lib/plazos/caducidad.ts).
alter table public.expedientes add column importacion_id uuid references public.importaciones (id) on delete set null;

create index clientes_importacion_idx on public.clientes (importacion_id) where importacion_id is not null;
create index casos_importacion_idx on public.casos (importacion_id) where importacion_id is not null;
create index expedientes_importacion_idx on public.expedientes (importacion_id) where importacion_id is not null;

-- ---------------------------------------------------------------------------
-- Importar: todo o nada. Corre con permisos del dueño porque con las políticas
-- de cada tabla, fila por fila, mil causas se pasan del tiempo que da Supabase.
-- Por eso controla acá lo único que viene de afuera, los clientes que ya están;
-- todo lo demás es nuevo y queda a nombre de quien importa.
--   p_clientes: [{ clave, id | null, nombre, tipo, documento, telefono, email }]
--   p_causas:   [{ cliente: clave, titulo, materia, contraparte, etapa, fecha_inicio,
--                  expediente: {…} | null, movimiento: {…} | null, vencimiento: {…} | null, nota }]
-- ---------------------------------------------------------------------------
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
        caso_id, caratula, numero, tipo, organismo, fuero, jurisdiccion, rol_cliente, tipo_proceso, estado,
        fecha_inicio, paso, paso_estado, importacion_id
      )
      values (
        v_caso, e ->> 'caratula', e ->> 'numero', (e ->> 'tipo')::public.tipo_expediente, e ->> 'organismo', e ->> 'fuero',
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
-- Deshacer
-- ---------------------------------------------------------------------------

-- De esas filas, cuáles tienen algo cargado o cambiado después de p_creada, en
-- cualquier tabla que dependa de ellas (también en las que se agreguen más adelante).
-- Con p_creada nulo alcanza con que haya algo. No se puede llamar desde la app.
create or replace function public.con_trabajo(p_tabla regclass, p_ids uuid[], p_creada timestamptz)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select k.conrelid::regclass as tabla, a.attname as columna,
      exists (select 1 from pg_catalog.pg_attribute x where x.attrelid = k.conrelid and x.attname = 'created_at' and not x.attisdropped) as crea,
      exists (select 1 from pg_catalog.pg_attribute x where x.attrelid = k.conrelid and x.attname = 'updated_at' and not x.attisdropped) as cambia
    from pg_catalog.pg_constraint k
    join pg_catalog.pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and k.confrelid = p_tabla
  loop
    return query execute format(
      'select t.%I from %s t where t.%I = any ($1) and ($2 is null or %s or %s)',
      r.columna, r.tabla, r.columna,
      case when r.crea then 't.created_at <> $2' else 'true' end,
      case when r.cambia then 't.updated_at <> $2' else 'false' end
    ) using p_ids, p_creada;
  end loop;
end;
$$;

-- Con permisos del dueño porque tiene que ver todo lo que cuelga de cada caso,
-- también lo que la persona no puede leer (los honorarios, si es secretaría).
-- Solo deshace quien importó, y solo lo que figura a su nombre.
create or replace function public.deshacer_importacion(p_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_creada timestamptz;
  v_casos uuid[];
  v_expedientes uuid[];
  v_clientes uuid[];
  v_quedan integer;
begin
  if v_yo is null or not public.sesion_completa() then
    raise exception 'Hace falta iniciar sesión.';
  end if;
  select i.created_at into v_creada from public.importaciones i
  where i.id = p_id and i.user_id = v_yo and i.deshecha_el is null for update;
  if not found then
    raise exception 'Esa importación no existe o ya se deshizo.';
  end if;

  -- Bloqueadas, para que nadie cargue algo entre el control y el borrado.
  perform 1 from public.casos k where k.importacion_id = p_id for update;
  perform 1 from public.expedientes e where e.importacion_id = p_id for update;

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

  select count(*) into v_quedan from public.casos k where k.importacion_id = p_id;
  update public.importaciones set deshecha_el = now(), quedaron = v_quedan where id = p_id;
  return v_quedan;
end;
$$;

revoke execute on function public.importar_causas(uuid, text, jsonb, jsonb), public.deshacer_importacion(uuid),
  public.con_trabajo(regclass, uuid[], timestamptz) from public, anon, authenticated;
grant execute on function public.importar_causas(uuid, text, jsonb, jsonb), public.deshacer_importacion(uuid) to authenticated;
