-- Prueba del tablero de administración. Correr después de aplicar todas las migraciones.
\set ON_ERROR_STOP 0
reset role;
-- Lo que el esquema simulado no trae y Supabase sí.
alter table auth.users add column if not exists email text, add column if not exists created_at timestamptz default now(), add column if not exists last_sign_in_at timestamptz;
alter table storage.objects add column if not exists metadata jsonb;
insert into auth.users (id, email) values ('ad000000-0000-0000-0000-0000000000a1', 'admin@ejemplo.com'), ('ab000000-0000-0000-0000-0000000000a1', 'a@ejemplo.com') on conflict do nothing;

-- Limpieza: nada que nombre a alguien.
select limpiar_falla('No existe «Pérez c/ Gómez» ni juan@x.com con DNI 12.345.678, Key (dni)=(ABC) https://x.com/a?b=1', 300)
  = 'No existe «…» ni (correo) con DNI #, Key (dni)=(…) (enlace)' as "saca nombres, correos y números";

set role authenticated;
-- Un abogado cualquiera, aunque sea editor: anota, pero no ve.
set request.jwt.claim.sub = 'ab000000-0000-0000-0000-0000000000a1';
set request.jwt.claims = '{"sub":"ab000000-0000-0000-0000-0000000000a1","app_metadata": {"rol": "editor"}, "user_metadata": {"administrador": true}}';
select anotar_falla('servidor', 'leer-cedula', '504', 'No contestó a tiempo');
select anotar_falla('servidor', 'leer-cedula', '504', 'No contestó a tiempo');
select anotar_falla('tarea', 'inventada'); -- se ignora: las tareas las anota la base
select count(*) = 0 as "el abogado no ve las fallas" from fallas;
-- deben fallar
select resumen_administracion();
select resolver_falla(1, true);
select * from fallas_cuentas;
insert into fallas (clave, tipo, lugar) values ('x', 'app', 'x');
select guardar_falla(null, 'app', 'x', null, null, null, null, null);

set request.jwt.claim.sub = 'ad000000-0000-0000-0000-0000000000a1';
set request.jwt.claims = '{"sub":"ad000000-0000-0000-0000-0000000000a1","app_metadata": {"administrador": true}}';
select count(*) = 1 and max(veces) = 2 and max(cuentas) = 1 as "una fila, dos veces, una cuenta" from fallas where lugar = 'leer-cedula';
select not exists (select 1 from fallas where lugar = 'inventada') as "no acepta tareas de la app";
select resolver_falla(id, true) from fallas where lugar = 'leer-cedula';
select resuelta_el is not null as "resuelta" from fallas where lugar = 'leer-cedula';
select anotar_falla('servidor', 'leer-cedula', '504', 'No contestó a tiempo');
select resuelta_el is null and volvio and cuentas = 2 as "volvió a pasar" from fallas where lugar = 'leer-cedula';
select (resumen_administracion() -> 'fallas' ->> 'abiertas')::int >= 1 as "el administrador ve el resumen";
select count(anotar_falla('app', 'vuelta')) as vueltas from generate_series(1, 150);
select veces < 100 as "freno por día" from fallas where lugar = 'vuelta';

-- Un trabajo que termina en error queda anotado; el tope del plan, no.
reset role;
insert into clientes (id, user_id, nombre) values ('c1000000-0000-0000-0000-0000000000a1', 'ab000000-0000-0000-0000-0000000000a1', 'Cliente de prueba');
insert into consultas (id, user_id, cliente_id, titulo) values ('c0000000-0000-0000-0000-0000000000a1', 'ab000000-0000-0000-0000-0000000000a1', 'c1000000-0000-0000-0000-0000000000a1', 'Prueba');
update consultas set analisis_estado = 'error', analisis_error = 'La IA no contestó' where id = 'c0000000-0000-0000-0000-0000000000a1';
select veces = 1 and cuentas = 1 as "anota el análisis fallido" from fallas where tipo = 'tarea' and lugar = 'Análisis de la consulta';
update consultas set analisis_estado = 'generando' where id = 'c0000000-0000-0000-0000-0000000000a1';
update consultas set analisis_estado = 'error', analisis_error = 'Llegaste al tope mensual del plan' where id = 'c0000000-0000-0000-0000-0000000000a1';
select count(*) = 1 as "el tope no es una falla" from fallas where tipo = 'tarea';

set role anon;
-- deben fallar
select * from fallas;
select anotar_falla('app', 'x');
select resumen_administracion();
reset role;
