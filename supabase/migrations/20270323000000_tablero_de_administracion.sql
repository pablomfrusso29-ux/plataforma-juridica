-- Tablero de administración: las fallas de la app y los números de uso.
--
-- Todo lo de acá lo ve solamente el administrador (es_administrador), y el
-- control está en la base. No trae nombres de clientes, casos ni expedientes.

-- --- Fallas ---------------------------------------------------------------------
-- Una fila por falla distinta, no por vez: si se repite, suma en `veces`.
-- La anota la app sola cuando una pantalla no abre o el servidor contesta mal, y
-- la base cuando un trabajo de la IA termina en error.

create table public.fallas (
  id bigint generated always as identity primary key,
  clave text not null unique,
  -- pantalla: no se pudo abrir. app: error suelto. servidor: un pedido que falló.
  -- tarea: un trabajo largo (análisis, escrito, lectura) que terminó en error.
  tipo text not null check (tipo in ('pantalla', 'app', 'servidor', 'tarea')),
  lugar text not null,
  codigo text,
  detalle text,
  pila text,
  version text,
  plataforma text,
  veces integer not null default 1,
  cuentas integer not null default 0,
  primera_vez timestamptz not null default now(),
  ultima_vez timestamptz not null default now(),
  resuelta_el timestamptz,
  -- Volvió a pasar después de marcarla resuelta.
  volvio boolean not null default false
);
create index fallas_ultima_idx on public.fallas (ultima_vez desc);

-- A cuántas cuentas distintas les pasó, y el freno por cuenta y por día.
create table public.fallas_cuentas (
  falla_id bigint not null references public.fallas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  dia date not null default current_date,
  en_el_dia integer not null default 1,
  primary key (falla_id, user_id)
);
create index fallas_cuentas_usuario_idx on public.fallas_cuentas (user_id, dia);

alter table public.fallas enable row level security;
alter table public.fallas_cuentas enable row level security;
create policy "fallas: ver, solo el administrador" on public.fallas
  for select to authenticated using ((select public.es_administrador()));
create policy "dos pasos" on public.fallas as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));
-- Quién tuvo cada falla no lo lee nadie desde la app.
create policy "fallas por cuenta: solo el servidor" on public.fallas_cuentas for all to authenticated using (false);
create policy "dos pasos" on public.fallas_cuentas as restrictive for all to authenticated
  using ((select public.sesion_completa())) with check ((select public.sesion_completa()));
revoke all on public.fallas, public.fallas_cuentas from anon, authenticated;
grant select on public.fallas to authenticated;
grant select, insert, update, delete on public.fallas, public.fallas_cuentas to service_role;

-- Saca lo que podría nombrar a alguien: lo que va entre comillas, correos,
-- enlaces, identificadores y números largos (DNI, CUIT, expedientes, montos).
create function public.limpiar_falla(p_texto text, p_largo integer)
returns text language sql immutable set search_path = '' as $$
  select nullif(left(btrim(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      left(p_texto, 4000),
      'https?://[^\s)]+', '(enlace)', 'g'),
      '[^\s@<>()]+@[^\s@<>()]+', '(correo)', 'g'),
      '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22}', '(id)', 'gi'),
      '«[^»]*»|“[^”]*”|"[^"]*"|`[^`]*`|''[^'']*''', '«…»', 'g'),
      '\(([^()]*)\)=\([^()]*\)', '(\1)=(…)', 'g'),
      '\d[\d.,/-]{2,}\d', '#', 'g')
  ), p_largo), '');
$$;

create function public.guardar_falla(
  p_usuario uuid, p_tipo text, p_lugar text, p_codigo text, p_detalle text, p_pila text, p_version text, p_plataforma text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_lugar text := coalesce(public.limpiar_falla(p_lugar, 120), 'sin dato');
  v_codigo text := public.limpiar_falla(p_codigo, 40);
  v_detalle text := public.limpiar_falla(p_detalle, 300);
  v_clave text := md5(concat_ws('|', p_tipo, v_lugar, coalesce(v_codigo, ''), coalesce(v_detalle, '')));
  v_id bigint;
begin
  update public.fallas set
    veces = veces + 1, ultima_vez = now(),
    volvio = volvio or resuelta_el is not null, resuelta_el = null,
    pila = coalesce(left(p_pila, 1500), pila), version = coalesce(left(p_version, 40), version), plataforma = coalesce(left(p_plataforma, 20), plataforma)
  where clave = v_clave returning id into v_id;
  if v_id is null then
    -- Con miles de fallas distintas sin mirar, una más no suma nada.
    if (select count(*) from public.fallas) >= 3000 then return; end if;
    insert into public.fallas (clave, tipo, lugar, codigo, detalle, pila, version, plataforma)
    values (v_clave, p_tipo, v_lugar, v_codigo, v_detalle, left(p_pila, 1500), left(p_version, 40), left(p_plataforma, 20))
    on conflict (clave) do update set veces = public.fallas.veces + 1, ultima_vez = now()
    returning id into v_id;
  end if;
  if p_usuario is not null then
    insert into public.fallas_cuentas (falla_id, user_id) values (v_id, p_usuario)
    on conflict (falla_id, user_id) do update
      set en_el_dia = case when public.fallas_cuentas.dia = current_date then public.fallas_cuentas.en_el_dia + 1 else 1 end, dia = current_date;
    update public.fallas set cuentas = (select count(*) from public.fallas_cuentas c where c.falla_id = v_id) where id = v_id;
  end if;
end $$;

-- La llama la app. Hasta 100 por cuenta y por día.
create function public.anotar_falla(
  p_tipo text, p_lugar text, p_codigo text default null, p_detalle text default null,
  p_pila text default null, p_version text default null, p_plataforma text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_usuario uuid := (select auth.uid());
begin
  if v_usuario is null or p_tipo is null or p_tipo not in ('pantalla', 'app', 'servidor') then return; end if;
  if (select coalesce(sum(c.en_el_dia), 0) from public.fallas_cuentas c where c.user_id = v_usuario and c.dia = current_date) >= 100 then return; end if;
  perform public.guardar_falla(v_usuario, p_tipo, p_lugar, p_codigo, p_detalle, p_pila, p_version, p_plataforma);
end $$;

-- Los trabajos que siguen solos en el servidor dejan el error en su tabla, y se
-- borra al reintentar. Acá queda anotado. Argumentos: qué trabajo es y la
-- columna con el mensaje.
create function public.anotar_falla_de_tarea()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fila jsonb := to_jsonb(new);
  v_detalle text := v_fila ->> tg_argv[1];
begin
  -- Llegar al tope del plan no es una falla.
  if coalesce(v_detalle, '') !~* '(tope mensual|demasiados pedidos)' then
    perform public.guardar_falla((v_fila ->> 'user_id')::uuid, 'tarea', tg_argv[0], null, v_detalle, null, null, null);
  end if;
  return null;
exception when others then
  -- Anotar la falla nunca puede frenar el trabajo.
  return null;
end $$;

create trigger falla_analisis after update of analisis_estado on public.consultas for each row
  when (new.analisis_estado = 'error' and old.analisis_estado is distinct from new.analisis_estado)
  execute function public.anotar_falla_de_tarea('Análisis de la consulta', 'analisis_error');
create trigger falla_fuentes after update of fuentes_estado on public.problemas for each row
  when (new.fuentes_estado = 'error' and old.fuentes_estado is distinct from new.fuentes_estado)
  execute function public.anotar_falla_de_tarea('Búsqueda de fuentes', 'fuentes_error');
create trigger falla_tablero after update of tablero_estado on public.problemas for each row
  when (new.tablero_estado = 'error' and old.tablero_estado is distinct from new.tablero_estado)
  execute function public.anotar_falla_de_tarea('Análisis del problema', 'tablero_error');
create trigger falla_escrito after update of estado on public.problema_escritos for each row
  when (new.estado = 'error' and old.estado is distinct from new.estado)
  execute function public.anotar_falla_de_tarea('Redacción del escrito', 'error');
create trigger falla_cuadro after update of estado on public.problema_cuadros for each row
  when (new.estado = 'error' and old.estado is distinct from new.estado)
  execute function public.anotar_falla_de_tarea('Cuadro de la demanda', 'error');
create trigger falla_dialogo after update of estado on public.problema_dialogo for each row
  when (new.estado = 'error' and old.estado is distinct from new.estado)
  execute function public.anotar_falla_de_tarea('Conversación con la IA', 'error');
create trigger falla_contrato after update of estado on public.contratos for each row
  when (new.estado = 'error' and old.estado is distinct from new.estado)
  execute function public.anotar_falla_de_tarea('Revisión del contrato', 'error');
create trigger falla_documento after update of estado on public.consulta_documentos for each row
  when (new.estado = 'error' and old.estado is distinct from new.estado)
  execute function public.anotar_falla_de_tarea('Lectura de un documento', 'error');
create trigger falla_audio after update of estado on public.entrevistas for each row
  when (new.estado = 'error' and old.estado is distinct from new.estado)
  execute function public.anotar_falla_de_tarea('Transcripción de la entrevista', 'error_mensaje');
create trigger falla_resumen after update of resumen_estado on public.entrevistas for each row
  when (new.resumen_estado = 'error' and old.resumen_estado is distinct from new.resumen_estado)
  execute function public.anotar_falla_de_tarea('Resumen de la entrevista', 'resumen_error');

create function public.resolver_falla(p_id bigint, p_resuelta boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_administrador() then raise exception 'Solo el administrador puede hacer esto.' using errcode = '42501'; end if;
  update public.fallas set resuelta_el = case when p_resuelta then now() end, volvio = volvio and not p_resuelta where id = p_id;
end $$;

-- --- Números ---------------------------------------------------------------------
-- Un solo pedido con todo lo que muestra el tablero. De la IA van los tokens, y
-- la app calcula el costo con la misma cuenta de los créditos. `largo`: más de
-- 100.000 tokens en un pedido, que en Haiku tiene otro precio.
create function public.resumen_administracion()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_mes timestamptz := date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires';
begin
  if not public.es_administrador() then raise exception 'Solo el administrador puede ver esto.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'cuentas', (select jsonb_build_object(
        'total', count(*), 'nuevas', count(*) filter (where u.created_at >= v_mes),
        'activas', count(*) filter (where u.last_sign_in_at >= now() - interval '30 days')) from auth.users u),
    'planes', (select coalesce(jsonb_object_agg(x.plan, x.n), '{}') from (select public.plan_de(u.id) as plan, count(*) as n from auth.users u group by 1) x),
    'fallas', (select jsonb_build_object('abiertas', count(*), 'hoy', count(*) filter (where f.ultima_vez >= now() - interval '24 hours'))
        from public.fallas f where f.resuelta_el is null),
    'uso', (select coalesce(jsonb_agg(x order by x.mes, x.tipo), '[]') from (
        select to_char(u.created_at at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM') as mes, u.tipo::text as tipo, u.modelo,
          coalesce(u.tokens_entrada, 0) > 100000 as largo, count(*) as pedidos, sum(u.cantidad) as cantidad,
          coalesce(sum(u.tokens_entrada), 0) as entrada, coalesce(sum(u.tokens_salida), 0) as salida, coalesce(sum(u.busquedas_web), 0) as busquedas
        from public.uso_ia u where u.created_at >= v_mes - interval '5 months' group by 1, 2, 3, 4) x),
    -- Quiénes usan más, en el mes: las 30 cuentas con más tokens.
    'uso_por_cuenta', (select coalesce(jsonb_agg(x), '[]') from (
        select a.email::text as cuenta, public.plan_de(a.id) as plan, u.tipo::text as tipo, u.modelo,
          coalesce(u.tokens_entrada, 0) > 100000 as largo, count(*) as pedidos, sum(u.cantidad) as cantidad,
          coalesce(sum(u.tokens_entrada), 0) as entrada, coalesce(sum(u.tokens_salida), 0) as salida, coalesce(sum(u.busquedas_web), 0) as busquedas
        from public.uso_ia u join auth.users a on a.id = u.user_id
        where u.created_at >= v_mes and u.user_id in (
          select t.user_id from public.uso_ia t where t.created_at >= v_mes group by t.user_id
          order by sum(coalesce(t.tokens_entrada, 0) + 5 * coalesce(t.tokens_salida, 0)) desc limit 30)
        group by 1, 2, 3, 4, 5) x),
    'contenido', jsonb_build_object(
        'normas', (select count(*) from public.biblioteca_normas),
        'articulos', (select count(*) from public.biblioteca_articulos) + (select count(*) from public.ccyc_articulos),
        'fallos', (select count(*) from public.fallos) + (select count(*) from public.fallos_prueba),
        'voces_sin_confirmar', (select count(*) from public.fuente_voces where estado = 'sugerida'),
        'voces_confirmadas', (select count(*) from public.fuente_voces where estado = 'validada'),
        'novedades_por_cargar', (select count(*) from public.novedades where estado = 'por_cargar'),
        'indices_hasta', (select max(fecha) from public.indices_diarios)),
    'sistema', jsonb_build_object(
        'base_bytes', pg_database_size(current_database()),
        'archivos', (select count(*) from storage.objects),
        'archivos_bytes', (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o),
        'ultima_ia', (select max(created_at) from public.uso_ia where tipo <> 'audio'),
        'ultimo_audio', (select max(created_at) from public.uso_ia where tipo = 'audio'),
        'dos_pasos_obligatorio', public.dos_pasos_obligatorio())
  );
end $$;

revoke execute on function public.limpiar_falla(text, integer), public.anotar_falla_de_tarea(),
  public.guardar_falla(uuid, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.anotar_falla(text, text, text, text, text, text, text), public.resolver_falla(bigint, boolean),
  public.resumen_administracion() from public, anon;
grant execute on function public.anotar_falla(text, text, text, text, text, text, text), public.resolver_falla(bigint, boolean),
  public.resumen_administracion() to authenticated;
