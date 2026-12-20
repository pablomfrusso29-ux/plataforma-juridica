-- Honorarios y tiempo.
--
--   cliente ──< acuerdo de honorarios (del cliente o de un caso)
--   cliente ──< registro de tiempo (del cliente, de una consulta o de un caso)
--   cliente ──< cobro
--
-- Un cliente puede combinar acuerdos: por consulta, por caso completo (de una
-- vez o en cuotas), abono mensual (con horas o consultas incluidas) y cuota
-- litis (porcentaje al cerrar el caso).
--
-- El tiempo se cuenta solo: la duración de cada audio transcripto, cada
-- análisis de una consulta y cada búsqueda de normas y fallos dejan su
-- registro (los minutos de análisis y de búsqueda son una estimación que el
-- abogado elige en su cuenta y puede corregir en cada registro). Además hay
-- un cronómetro y la carga a mano.

-- ---------------------------------------------------------------------------
-- Preferencias del abogado
-- ---------------------------------------------------------------------------

alter table public.perfiles
  add column minutos_por_analisis integer not null default 15
    check (minutos_por_analisis between 0 and 600),
  add column minutos_por_busqueda integer not null default 10
    check (minutos_por_busqueda between 0 and 600);

grant update (minutos_por_analisis, minutos_por_busqueda) on public.perfiles to authenticated;

-- ---------------------------------------------------------------------------
-- Acuerdos de honorarios
-- ---------------------------------------------------------------------------

create table public.acuerdos_honorarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  -- Si es de un caso; si no, vale para todo el cliente.
  caso_id uuid references public.casos (id) on delete cascade,
  modalidad text not null check (modalidad in ('consulta', 'caso', 'abono', 'cuota_litis')),
  moneda text not null default 'ARS' check (length(trim(moneda)) > 0),
  -- Consulta: por cada consulta. Caso: total del caso. Abono: por mes.
  monto numeric(14, 2) check (monto is null or monto >= 0),
  -- Caso en cuotas (1 = de una vez).
  cuotas integer check (cuotas is null or cuotas between 1 and 120),
  -- Lo que cubre el abono por mes.
  horas_incluidas numeric(6, 2) check (horas_incluidas is null or horas_incluidas >= 0),
  consultas_incluidas integer check (consultas_incluidas is null or consultas_incluidas >= 0),
  -- Cuota litis: porcentaje de lo que se obtenga al cerrar.
  porcentaje numeric(5, 2) check (porcentaje is null or (porcentaje > 0 and porcentaje <= 100)),
  desde date not null default current_date,
  hasta date,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint acuerdo_completo check (
    case modalidad
      when 'cuota_litis' then porcentaje is not null and caso_id is not null
      when 'caso' then monto is not null and caso_id is not null
      else monto is not null
    end
  ),
  constraint acuerdo_fechas check (hasta is null or hasta >= desde)
);

create index acuerdos_cliente_idx on public.acuerdos_honorarios (cliente_id, desde desc);

create trigger acuerdos_honorarios_updated_at
  before update on public.acuerdos_honorarios
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Registros de tiempo
-- ---------------------------------------------------------------------------

create table public.registros_tiempo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  caso_id uuid references public.casos (id) on delete set null,
  consulta_id uuid references public.consultas (id) on delete set null,
  -- Audio que originó el registro (uno por audio).
  entrevista_id uuid unique references public.entrevistas (id) on delete set null,
  origen text not null check (origen in ('audio', 'analisis', 'fuentes', 'cronometro', 'manual')),
  fecha date not null default current_date,
  -- Null solo mientras el cronómetro corre.
  minutos numeric(8, 2) check (minutos is null or minutos >= 0),
  inicio timestamptz,
  fin timestamptz,
  descripcion text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint registro_con_minutos check (
    minutos is not null or (origen = 'cronometro' and inicio is not null and fin is null)
  ),
  constraint registro_horario check (fin is null or inicio is null or fin >= inicio)
);

create index registros_cliente_idx on public.registros_tiempo (cliente_id, fecha desc);
-- Un solo cronómetro en marcha por abogado.
create unique index registros_un_cronometro on public.registros_tiempo (user_id)
  where origen = 'cronometro' and fin is null;

-- Al parar el cronómetro, los minutos salen solos del inicio y el fin.
create or replace function public.minutos_del_cronometro()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.origen = 'cronometro' and new.inicio is not null and new.fin is not null
     and (tg_op = 'INSERT' or old.fin is null or new.minutos is null) then
    new.minutos := round(extract(epoch from (new.fin - new.inicio)) / 60.0, 2);
  end if;
  return new;
end;
$$;

create trigger registros_minutos
  before insert or update on public.registros_tiempo
  for each row execute function public.minutos_del_cronometro();

create trigger registros_tiempo_updated_at
  before update on public.registros_tiempo
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Cobros
-- ---------------------------------------------------------------------------

create table public.cobros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  caso_id uuid references public.casos (id) on delete set null,
  acuerdo_id uuid references public.acuerdos_honorarios (id) on delete set null,
  fecha date not null default current_date,
  monto numeric(14, 2) not null check (monto > 0),
  moneda text not null default 'ARS' check (length(trim(moneda)) > 0),
  concepto text,
  medio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index cobros_cliente_idx on public.cobros (cliente_id, fecha desc);

create trigger cobros_updated_at
  before update on public.cobros
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Integridad
-- ---------------------------------------------------------------------------

create or replace function public.caso_del_cliente(p_caso_id uuid, p_cliente_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select p_caso_id is null or exists (
    select 1 from public.casos c
    where c.id = p_caso_id and c.cliente_id = p_cliente_id and c.user_id = (select auth.uid())
  );
$$;

create or replace function public.consulta_del_cliente(p_consulta_id uuid, p_cliente_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select p_consulta_id is null or exists (
    select 1 from public.consultas c
    where c.id = p_consulta_id and c.cliente_id = p_cliente_id and c.user_id = (select auth.uid())
  );
$$;

create or replace function public.acuerdo_del_cliente(p_acuerdo_id uuid, p_cliente_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select p_acuerdo_id is null or exists (
    select 1 from public.acuerdos_honorarios a
    where a.id = p_acuerdo_id and a.cliente_id = p_cliente_id and a.user_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Registros automáticos
-- ---------------------------------------------------------------------------
-- Corren con permisos del dueño porque la app no puede crear registros de
-- origen audio, análisis ni búsqueda.

-- Audio transcripto: su duración, redondeada hacia arriba al minuto.
create or replace function public.registrar_tiempo_de_audio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cliente uuid;
begin
  if new.duracion_segundos is null or new.duracion_segundos <= 0 then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.duracion_segundos is not distinct from new.duracion_segundos then
    return new;
  end if;

  select coalesce(
    (select k.cliente_id from public.casos k where k.id = new.caso_id),
    (select q.cliente_id from public.consultas q where q.id = new.consulta_id)
  ) into v_cliente;
  if v_cliente is null then
    return new;
  end if;

  insert into public.registros_tiempo
    (user_id, cliente_id, caso_id, consulta_id, entrevista_id, origen, fecha, minutos, descripcion)
  values (
    new.user_id, v_cliente, new.caso_id, new.consulta_id, new.id, 'audio',
    coalesce(new.fecha_entrevista, current_date),
    ceil(new.duracion_segundos / 60.0),
    'Escuchar: ' || new.titulo
  )
  on conflict (entrevista_id) do update set minutos = excluded.minutos;
  return new;
end;
$$;

create trigger entrevistas_tiempo
  after insert or update of duracion_segundos on public.entrevistas
  for each row execute function public.registrar_tiempo_de_audio();

-- Análisis de una consulta terminado.
create or replace function public.registrar_tiempo_de_analisis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_minutos integer;
begin
  if new.analizado_at is null or new.analizado_at is not distinct from old.analizado_at then
    return new;
  end if;
  select coalesce(p.minutos_por_analisis, 15) into v_minutos
    from public.perfiles p where p.id = new.user_id;

  insert into public.registros_tiempo
    (user_id, cliente_id, consulta_id, origen, fecha, minutos, descripcion)
  values (
    new.user_id, new.cliente_id, new.id, 'analisis', current_date,
    coalesce(v_minutos, 15), 'Análisis de la consulta: ' || new.titulo
  );
  return new;
end;
$$;

create trigger consultas_tiempo
  after update of analizado_at on public.consultas
  for each row execute function public.registrar_tiempo_de_analisis();

-- Búsqueda de normas y fallos terminada.
create or replace function public.registrar_tiempo_de_busqueda()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_minutos integer;
  v_cliente uuid;
begin
  if new.fuentes_at is null or new.fuentes_at is not distinct from old.fuentes_at then
    return new;
  end if;
  select q.cliente_id into v_cliente from public.consultas q where q.id = new.consulta_id;
  select coalesce(p.minutos_por_busqueda, 10) into v_minutos
    from public.perfiles p where p.id = new.user_id;

  insert into public.registros_tiempo
    (user_id, cliente_id, caso_id, consulta_id, origen, fecha, minutos, descripcion)
  values (
    new.user_id, v_cliente, new.caso_id, new.consulta_id, 'fuentes', current_date,
    coalesce(v_minutos, 10), 'Normas y fallos: ' || new.titulo
  );
  return new;
end;
$$;

create trigger problemas_tiempo
  after update of fuentes_at on public.problemas
  for each row execute function public.registrar_tiempo_de_busqueda();

revoke execute on function public.registrar_tiempo_de_audio() from public, anon, authenticated;
revoke execute on function public.registrar_tiempo_de_analisis() from public, anon, authenticated;
revoke execute on function public.registrar_tiempo_de_busqueda() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Seguridad
-- ---------------------------------------------------------------------------

alter table public.acuerdos_honorarios enable row level security;
alter table public.registros_tiempo enable row level security;
alter table public.cobros enable row level security;

create policy "acuerdos propios" on public.acuerdos_honorarios
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_cliente(cliente_id)
    and public.caso_del_cliente(caso_id, cliente_id)
  );

create policy "registros propios: ver" on public.registros_tiempo
  for select to authenticated
  using (user_id = (select auth.uid()));

-- La app solo crea registros del cronómetro o cargados a mano.
create policy "registros propios: crear" on public.registros_tiempo
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and origen in ('cronometro', 'manual')
    and public.es_mi_cliente(cliente_id)
    and public.caso_del_cliente(caso_id, cliente_id)
    and public.consulta_del_cliente(consulta_id, cliente_id)
  );

-- Cualquier registro se puede corregir (minutos, fecha, descripción, caso).
create policy "registros propios: corregir" on public.registros_tiempo
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.caso_del_cliente(caso_id, cliente_id)
  );

create policy "registros propios: borrar" on public.registros_tiempo
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "cobros propios" on public.cobros
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_cliente(cliente_id)
    and public.caso_del_cliente(caso_id, cliente_id)
    and public.acuerdo_del_cliente(acuerdo_id, cliente_id)
  );

grant select, delete on public.acuerdos_honorarios to authenticated;
grant insert (
  cliente_id, caso_id, modalidad, moneda, monto, cuotas, horas_incluidas,
  consultas_incluidas, porcentaje, desde, hasta, notas
) on public.acuerdos_honorarios to authenticated;
grant update (
  caso_id, modalidad, moneda, monto, cuotas, horas_incluidas,
  consultas_incluidas, porcentaje, desde, hasta, notas
) on public.acuerdos_honorarios to authenticated;

grant select, delete on public.registros_tiempo to authenticated;
grant insert (cliente_id, caso_id, consulta_id, origen, fecha, minutos, inicio, fin, descripcion)
  on public.registros_tiempo to authenticated;
grant update (caso_id, fecha, minutos, fin, descripcion) on public.registros_tiempo to authenticated;

grant select, delete on public.cobros to authenticated;
grant insert (cliente_id, caso_id, acuerdo_id, fecha, monto, moneda, concepto, medio)
  on public.cobros to authenticated;
grant update (caso_id, acuerdo_id, fecha, monto, moneda, concepto, medio)
  on public.cobros to authenticated;

grant execute on function public.caso_del_cliente(uuid, uuid) to authenticated;
grant execute on function public.consulta_del_cliente(uuid, uuid) to authenticated;
grant execute on function public.acuerdo_del_cliente(uuid, uuid) to authenticated;
