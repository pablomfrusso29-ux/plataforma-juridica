-- Verificación en dos pasos (20270301020000_dos_pasos.sql).
\set ON_ERROR_STOP 0
reset role;
reset request.jwt.claims;
insert into auth.users (id) values ('d1000000-0000-0000-0000-0000000000d1'), ('d2000000-0000-0000-0000-0000000000d2');
insert into auth.mfa_factors (user_id, status) values ('d1000000-0000-0000-0000-0000000000d1', 'verified'), ('d2000000-0000-0000-0000-0000000000d2', 'unverified');
insert into clientes (id, user_id, nombre) values
  ('d1000000-0000-0000-0000-0000000000d1', 'd1000000-0000-0000-0000-0000000000d1', 'Actora de prueba'),
  ('d2000000-0000-0000-0000-0000000000d2', 'd2000000-0000-0000-0000-0000000000d2', 'Actora de prueba');
insert into consultas (user_id, cliente_id, titulo) values ('d1000000-0000-0000-0000-0000000000d1', 'd1000000-0000-0000-0000-0000000000d1', 'De D1'), ('d2000000-0000-0000-0000-0000000000d2', 'd2000000-0000-0000-0000-0000000000d2', 'De D2');
select count(*) = 0 as "todas las tablas tienen la política" from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
    and not exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'dos pasos' and not p.polpermissive);
set role authenticated;
set request.jwt.claim.sub = 'd1000000-0000-0000-0000-0000000000d1';
set request.jwt.claims = '{"aal":"aal1"}';
select count(*) = 0 as "con app vinculada y sin código no ve nada" from consultas;
insert into consultas (cliente_id, titulo) values ('d1000000-0000-0000-0000-0000000000d1', 'x'); -- debe fallar
select antes_de_cada_pedido(); -- debe fallar
set request.path = '/rpc/dos_pasos_obligatorio';
select antes_de_cada_pedido();
select dos_pasos_obligatorio() = false as "todavía es optativa";
reset request.path;
set request.jwt.claims = '{"aal":"aal2"}';
select count(*) = 1 as "con el código, sí" from consultas;
select antes_de_cada_pedido();
set request.jwt.claim.sub = 'd2000000-0000-0000-0000-0000000000d2';
set request.jwt.claims = '{"aal":"aal1"}';
select count(*) = 1 as "sin app vinculada entra igual" from consultas;
update ajustes_app set dos_pasos_obligatorio = true; -- debe fallar
reset role;
update ajustes_app set dos_pasos_obligatorio = true;
set role authenticated;
select count(*) = 0 as "obligatoria: ya no" from consultas;
reset role;
update ajustes_app set dos_pasos_obligatorio = false;
reset request.jwt.claims;
reset request.jwt.claim.sub;
set role anon;
select antes_de_cada_pedido();
reset role;
select not has_function_privilege('anon', 'crear_perfil()', 'execute') and not has_function_privilege('authenticated', 'mover_con_expediente()', 'execute') as "disparadores: no se llaman por la API";
