-- Estudios con varios abogados.
--
-- Hasta ahora cada abogado veía solo lo suyo. Con esta migración un abogado
-- puede crear un estudio e invitar a colegas con un código: todos los miembros
-- ven y trabajan los clientes, consultas, casos, expedientes, vencimientos y
-- entrevistas de los demás. Las filas siguen teniendo user_id (quién las cargó),
-- y la seguridad por filas pasa de «user_id = yo» a «user_id es de mi estudio»
-- (public.mis_colegas()). Quien no está en un estudio sigue viendo solo lo suyo.
--
-- Roles: titular (crea el estudio, invita y quita miembros), abogado y
-- secretaria. La secretaría no ve los acuerdos, cobros ni registros de tiempo
-- de los demás. Cada uno corrige y borra solo su propio tiempo.
--
-- Si un miembro deja el estudio, lo que cargó sigue siendo suyo y deja de
-- verse en el estudio.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.estudios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 2 and 120),
  creado_por uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create type public.rol_estudio as enum ('titular', 'abogado', 'secretaria');

-- Un usuario pertenece a un solo estudio.
create table public.estudio_miembros (
  user_id uuid primary key references auth.users (id) on delete cascade,
  estudio_id uuid not null references public.estudios (id) on delete cascade,
  rol public.rol_estudio not null,
  alta timestamptz not null default now()
);

create index estudio_miembros_estudio_idx on public.estudio_miembros (estudio_id);

-- Invitaciones de un solo uso, por código, que vencen a los 7 días.
create table public.estudio_invitaciones (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.estudios (id) on delete cascade,
  codigo text not null unique,
  rol public.rol_estudio not null check (rol <> 'titular'),
  creada_por uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vence timestamptz not null default now() + interval '7 days',
  usada_por uuid references auth.users (id) on delete set null,
  usada_el timestamptz,
  created_at timestamptz not null default now()
);

alter table public.estudios enable row level security;
alter table public.estudio_miembros enable row level security;
alter table public.estudio_invitaciones enable row level security;

-- ---------------------------------------------------------------------------
-- Funciones base de la seguridad por filas
-- ---------------------------------------------------------------------------

-- Yo y, si estoy en un estudio, los demás miembros. Es security definer para
-- leer estudio_miembros sin depender de sus propias políticas.
create or replace function public.mis_colegas()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid())
  union
  select m2.user_id
  from public.estudio_miembros m1
  join public.estudio_miembros m2 on m2.estudio_id = m1.estudio_id
  where m1.user_id = (select auth.uid());
$$;

-- Lo mismo para las funciones del servidor, que usan la clave de servicio y
-- no tienen auth.uid(). Solo la puede llamar el rol de servicio.
create or replace function public.colegas_de(p_user_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id
  union
  select m2.user_id
  from public.estudio_miembros m1
  join public.estudio_miembros m2 on m2.estudio_id = m1.estudio_id
  where m1.user_id = p_user_id;
$$;

create or replace function public.mi_estudio()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select estudio_id from public.estudio_miembros where user_id = (select auth.uid());
$$;

create or replace function public.mi_rol()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select rol::text from public.estudio_miembros where user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Políticas de las tablas del estudio
-- ---------------------------------------------------------------------------

create policy "estudio propio: ver" on public.estudios
  for select to authenticated
  using (id = (select public.mi_estudio()));

create policy "estudio propio: renombrar (titular)" on public.estudios
  for update to authenticated
  using (id = (select public.mi_estudio()) and (select public.mi_rol()) = 'titular')
  with check (id = (select public.mi_estudio()));

create policy "miembros del estudio: ver" on public.estudio_miembros
  for select to authenticated
  using (estudio_id = (select public.mi_estudio()));

create policy "invitaciones del estudio: ver (titular)" on public.estudio_invitaciones
  for select to authenticated
  using (estudio_id = (select public.mi_estudio()) and (select public.mi_rol()) = 'titular');

-- Los colegas se ven el nombre y la matrícula.
create policy "perfiles del estudio: ver" on public.perfiles
  for select to authenticated
  using (id in (select public.mis_colegas()));

-- ---------------------------------------------------------------------------
-- Acciones (todo cambio de miembros pasa por acá)
-- ---------------------------------------------------------------------------

create or replace function public.crear_estudio(p_nombre text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Hace falta iniciar sesión.';
  end if;
  if exists (select 1 from public.estudio_miembros where user_id = (select auth.uid())) then
    raise exception 'Ya formás parte de un estudio.';
  end if;
  insert into public.estudios (nombre, creado_por) values (trim(p_nombre), (select auth.uid())) returning id into v_id;
  insert into public.estudio_miembros (user_id, estudio_id, rol) values ((select auth.uid()), v_id, 'titular');
  return v_id;
end;
$$;

create or replace function public.crear_invitacion(p_rol public.rol_estudio)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codigo text;
  v_estudio uuid := public.mi_estudio();
begin
  if v_estudio is null or public.mi_rol() <> 'titular' then
    raise exception 'Solo el titular del estudio puede invitar.';
  end if;
  if p_rol = 'titular' then
    raise exception 'El estudio tiene un solo titular.';
  end if;
  -- 8 letras y números sin los que se confunden (0, O, 1, I, L).
  loop
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
      into v_codigo from generate_series(1, 8);
    exit when not exists (select 1 from public.estudio_invitaciones where codigo = v_codigo);
  end loop;
  insert into public.estudio_invitaciones (estudio_id, codigo, rol, creada_por)
  values (v_estudio, v_codigo, p_rol, (select auth.uid()));
  return v_codigo;
end;
$$;

create or replace function public.unirse_al_estudio(p_codigo text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.estudio_invitaciones;
begin
  if (select auth.uid()) is null then
    raise exception 'Hace falta iniciar sesión.';
  end if;
  if exists (select 1 from public.estudio_miembros where user_id = (select auth.uid())) then
    raise exception 'Ya formás parte de un estudio. Primero salí del actual.';
  end if;
  select * into inv from public.estudio_invitaciones
  where codigo = upper(trim(p_codigo)) for update;
  if not found or inv.usada_por is not null or inv.vence < now() then
    raise exception 'El código no existe, ya se usó o venció.';
  end if;
  insert into public.estudio_miembros (user_id, estudio_id, rol) values ((select auth.uid()), inv.estudio_id, inv.rol);
  update public.estudio_invitaciones set usada_por = (select auth.uid()), usada_el = now() where id = inv.id;
  return inv.estudio_id;
end;
$$;

create or replace function public.quitar_del_estudio(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio uuid := public.mi_estudio();
begin
  if v_estudio is null or public.mi_rol() <> 'titular' then
    raise exception 'Solo el titular puede quitar miembros.';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'El titular no puede quitarse a sí mismo.';
  end if;
  delete from public.estudio_miembros where user_id = p_user_id and estudio_id = v_estudio;
end;
$$;

-- Cualquier miembro puede irse. Si se va el titular y quedan miembros, el
-- más antiguo pasa a ser titular; si no queda nadie, el estudio se borra.
create or replace function public.salir_del_estudio()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.estudio_miembros;
  v_sucesor uuid;
begin
  select * into m from public.estudio_miembros where user_id = (select auth.uid());
  if not found then
    return;
  end if;
  delete from public.estudio_miembros where user_id = m.user_id;
  if m.rol = 'titular' then
    select user_id into v_sucesor from public.estudio_miembros
    where estudio_id = m.estudio_id order by (rol = 'abogado') desc, alta limit 1;
    if v_sucesor is null then
      delete from public.estudios where id = m.estudio_id;
    else
      update public.estudio_miembros set rol = 'titular' where user_id = v_sucesor;
    end if;
  end if;
end;
$$;

create or replace function public.cambiar_rol_en_estudio(p_user_id uuid, p_rol public.rol_estudio)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estudio uuid := public.mi_estudio();
begin
  if v_estudio is null or public.mi_rol() <> 'titular' then
    raise exception 'Solo el titular puede cambiar roles.';
  end if;
  if p_rol = 'titular' or p_user_id = (select auth.uid()) then
    raise exception 'El rol de titular no se cambia desde acá.';
  end if;
  update public.estudio_miembros set rol = p_rol where user_id = p_user_id and estudio_id = v_estudio;
end;
$$;

-- ---------------------------------------------------------------------------
-- Funciones de pertenencia: de «es mío» a «es de mi estudio»
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.acuerdo_del_cliente(p_acuerdo_id uuid, p_cliente_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select p_acuerdo_id is null or exists (
    select 1 from public.acuerdos_honorarios a
    where a.id = p_acuerdo_id and a.cliente_id = p_cliente_id and a.user_id in (select public.mis_colegas())
  );
$function$;

CREATE OR REPLACE FUNCTION public.caso_del_cliente(p_caso_id uuid, p_cliente_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select p_caso_id is null or exists (
    select 1 from public.casos c
    where c.id = p_caso_id and c.cliente_id = p_cliente_id and c.user_id in (select public.mis_colegas())
  );
$function$;

CREATE OR REPLACE FUNCTION public.consulta_del_cliente(p_consulta_id uuid, p_cliente_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select p_consulta_id is null or exists (
    select 1 from public.consultas c
    where c.id = p_consulta_id and c.cliente_id = p_cliente_id and c.user_id in (select public.mis_colegas())
  );
$function$;

CREATE OR REPLACE FUNCTION public.es_mi_caso(p_caso_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.casos c
    where c.id = p_caso_id and c.user_id in (select public.mis_colegas())
  );
$function$;

CREATE OR REPLACE FUNCTION public.es_mi_cliente(p_cliente_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.clientes c
    where c.id = p_cliente_id and c.user_id in (select public.mis_colegas())
  );
$function$;

CREATE OR REPLACE FUNCTION public.es_mi_consulta(p_consulta_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.consultas c
    where c.id = p_consulta_id and c.user_id in (select public.mis_colegas())
  );
$function$;

CREATE OR REPLACE FUNCTION public.es_mi_expediente(p_expediente_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.expedientes e
    where e.id = p_expediente_id and e.user_id in (select public.mis_colegas())
  );
$function$;

CREATE OR REPLACE FUNCTION public.es_mi_fuente(p_fuente_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.fuentes f
    where f.id = p_fuente_id and f.user_id in (select public.mis_colegas())
  );
$function$;


-- ---------------------------------------------------------------------------
-- Políticas de las tablas de trabajo
-- ---------------------------------------------------------------------------

drop policy "acuerdos propios" on public.acuerdos_honorarios;
create policy "acuerdos propios" on public.acuerdos_honorarios for all to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) OR ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas)) AND (( SELECT public.mi_rol() AS mi_rol) IS DISTINCT FROM 'secretaria'::text))))
  with check ((((user_id = ( SELECT auth.uid() AS uid)) OR ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas)) AND (( SELECT public.mi_rol() AS mi_rol) IS DISTINCT FROM 'secretaria'::text))) AND es_mi_cliente(cliente_id) AND caso_del_cliente(caso_id, cliente_id)));

drop policy "adjuntos propios" on public.adjuntos;
create policy "adjuntos propios" on public.adjuntos for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_expediente(expediente_id) AND movimiento_del_expediente(movimiento_id, expediente_id) AND (storage_path ~~ ((((user_id)::text || '/'::text) || (expediente_id)::text) || '/%'::text))));

drop policy "fuentes del caso propias" on public.caso_fuentes;
create policy "fuentes del caso propias" on public.caso_fuentes for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_caso(caso_id) AND es_mi_fuente(fuente_id)));

drop policy "casos propios" on public.casos;
create policy "casos propios" on public.casos for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_cliente(cliente_id) AND ((consulta_id IS NULL) OR es_mi_consulta(consulta_id))));

drop policy "clientes propios" on public.clientes;
create policy "clientes propios" on public.clientes for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check (user_id IN ( SELECT public.mis_colegas() AS mis_colegas));

drop policy "cobros propios" on public.cobros;
create policy "cobros propios" on public.cobros for all to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) OR ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas)) AND (( SELECT public.mi_rol() AS mi_rol) IS DISTINCT FROM 'secretaria'::text))))
  with check ((((user_id = ( SELECT auth.uid() AS uid)) OR ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas)) AND (( SELECT public.mi_rol() AS mi_rol) IS DISTINCT FROM 'secretaria'::text))) AND es_mi_cliente(cliente_id) AND caso_del_cliente(caso_id, cliente_id) AND acuerdo_del_cliente(acuerdo_id, cliente_id)));

drop policy "consultas propias" on public.consultas;
create policy "consultas propias" on public.consultas for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_cliente(cliente_id)));

drop policy "entrevistas propias" on public.entrevistas;
create policy "entrevistas propias" on public.entrevistas for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND ((caso_id IS NULL) OR es_mi_caso(caso_id)) AND ((consulta_id IS NULL) OR es_mi_consulta(consulta_id)) AND ((expediente_id IS NULL) OR expediente_del_caso(expediente_id, caso_id)) AND (storage_path ~~ ((user_id)::text || '/%'::text))));

drop policy "expedientes propios" on public.expedientes;
create policy "expedientes propios" on public.expedientes for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_caso(caso_id)));

drop policy "fuentes propias" on public.fuentes;
create policy "fuentes propias" on public.fuentes for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check (user_id IN ( SELECT public.mis_colegas() AS mis_colegas));

drop policy "movimientos propios" on public.movimientos;
create policy "movimientos propios" on public.movimientos for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_expediente(expediente_id)));

drop policy "notas propias" on public.notas;
create policy "notas propias" on public.notas for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_caso(caso_id) AND expediente_del_caso(expediente_id, caso_id)));

drop policy "partes propias" on public.partes;
create policy "partes propias" on public.partes for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_expediente(expediente_id)));

drop policy "problemas propios" on public.problemas;
create policy "problemas propios" on public.problemas for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_consulta(consulta_id) AND ((caso_id IS NULL) OR es_mi_caso(caso_id))));

drop policy "registros propios: ver" on public.registros_tiempo;
create policy "registros propios: ver" on public.registros_tiempo for select to authenticated
  using (((user_id = ( SELECT auth.uid() AS uid)) OR ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas)) AND (( SELECT public.mi_rol() AS mi_rol) IS DISTINCT FROM 'secretaria'::text))));

drop policy "tareas propias" on public.tareas;
create policy "tareas propias" on public.tareas for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_caso(caso_id)));

drop policy "vencimientos propios" on public.vencimientos;
create policy "vencimientos propios" on public.vencimientos for all to authenticated
  using (user_id IN ( SELECT public.mis_colegas() AS mis_colegas))
  with check ((user_id IN ( SELECT public.mis_colegas() AS mis_colegas) AND es_mi_caso(caso_id) AND expediente_del_caso(expediente_id, caso_id) AND movimiento_del_expediente(movimiento_id, expediente_id)));

-- ---------------------------------------------------------------------------
-- Archivos: cada uno sube a su carpeta; los colegas pueden ver y borrar.
-- ---------------------------------------------------------------------------

drop policy "adjuntos: carpeta propia (ver)" on storage.objects;
create policy "adjuntos: carpeta propia (ver)" on storage.objects
  for select to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] in (select c::text from public.mis_colegas() c));

drop policy "adjuntos: carpeta propia (borrar)" on storage.objects;
create policy "adjuntos: carpeta propia (borrar)" on storage.objects
  for delete to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] in (select c::text from public.mis_colegas() c));

drop policy "entrevistas: carpeta propia (ver)" on storage.objects;
create policy "entrevistas: carpeta propia (ver)" on storage.objects
  for select to authenticated
  using (bucket_id = 'entrevistas' and (storage.foldername(name))[1] in (select c::text from public.mis_colegas() c));

drop policy "entrevistas: carpeta propia (borrar)" on storage.objects;
create policy "entrevistas: carpeta propia (borrar)" on storage.objects
  for delete to authenticated
  using (bucket_id = 'entrevistas' and (storage.foldername(name))[1] in (select c::text from public.mis_colegas() c));

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------

grant select on public.estudios, public.estudio_miembros, public.estudio_invitaciones to authenticated;
grant update (nombre) on public.estudios to authenticated;

revoke execute on function public.mis_colegas() from public, anon;
revoke execute on function public.mi_estudio() from public, anon;
revoke execute on function public.mi_rol() from public, anon;
revoke execute on function public.colegas_de(uuid) from public, anon, authenticated;
revoke execute on function public.crear_estudio(text) from public, anon;
revoke execute on function public.crear_invitacion(public.rol_estudio) from public, anon;
revoke execute on function public.unirse_al_estudio(text) from public, anon;
revoke execute on function public.quitar_del_estudio(uuid) from public, anon;
revoke execute on function public.salir_del_estudio() from public, anon;
revoke execute on function public.cambiar_rol_en_estudio(uuid, public.rol_estudio) from public, anon;

grant execute on function public.mis_colegas() to authenticated;
grant execute on function public.mi_estudio() to authenticated;
grant execute on function public.mi_rol() to authenticated;
grant execute on function public.colegas_de(uuid) to service_role;
grant execute on function public.crear_estudio(text) to authenticated;
grant execute on function public.crear_invitacion(public.rol_estudio) to authenticated;
grant execute on function public.unirse_al_estudio(text) to authenticated;
grant execute on function public.quitar_del_estudio(uuid) to authenticated;
grant execute on function public.salir_del_estudio() to authenticated;
grant execute on function public.cambiar_rol_en_estudio(uuid, public.rol_estudio) to authenticated;
