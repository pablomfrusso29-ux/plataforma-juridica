-- Prueba del panel de administración. Correr después de aplicar todas las migraciones.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('ad000000-0000-0000-0000-0000000000ad'), ('ab000000-0000-0000-0000-0000000000ab') on conflict do nothing;
insert into respaldos (user_id, terminado_at, comprobado) values ('ad000000-0000-0000-0000-0000000000ad', now(), true);

set role authenticated;
-- Un abogado cualquiera, aunque sea editor o se lo escriba en sus propios datos.
set request.jwt.claim.sub = 'ab000000-0000-0000-0000-0000000000ab';
set request.jwt.claims = '{"app_metadata": {"rol": "editor"}, "user_metadata": {"administrador": true}}';
select not es_administrador() as "el editor no es administrador";
select count(*) = 0 as "no ve los respaldos" from respaldos;

set request.jwt.claim.sub = 'ad000000-0000-0000-0000-0000000000ad';
set request.jwt.claims = '{"app_metadata": {"administrador": true}}';
select es_administrador() as "es administrador";
select count(*) >= 1 as "ve los respaldos" from respaldos;
-- deben fallar: los anota solo el servidor
insert into respaldos (user_id) values ('ad000000-0000-0000-0000-0000000000ad');
update respaldos set comprobado = false;
delete from respaldos;

set role anon;
-- deben fallar
select * from respaldos;
select es_administrador();
reset role;
