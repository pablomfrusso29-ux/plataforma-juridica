-- Prueba que sin el segundo paso (aal2) la base no entregue ni acepte datos.
-- Correr después de 10-seguridad-por-usuario.sql (usa los datos de la abogada A).
-- Las líneas marcadas "debe fallar" tienen que dar error de RLS.
\set ON_ERROR_STOP 0
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

\echo '-- solo contraseña (aal1): A no ve nada, ni siquiera lo suyo (todo 0)'
set request.jwt.claims = '{"aal":"aal1"}';
select count(*) expedientes from expedientes;
select count(*) movimientos from movimientos;
select count(*) vencimientos from vencimientos;
select count(*) adjuntos from adjuntos;
select count(*) perfiles from perfiles;
select count(*) archivos from storage.objects;
\echo '-- debe fallar: crear expediente sin segundo paso'
insert into expedientes (caratula) values ('Actora c/ Demandada s/ daños');
\echo '-- debe fallar: subir archivo sin segundo paso'
insert into storage.objects (bucket_id, name) values ('adjuntos','11111111-1111-1111-1111-111111111111/x/b.pdf');
\echo '-- update sin segundo paso: 0 filas'
update expedientes set caratula = 'x';

\echo '-- sin dato de nivel en el token: tampoco ve nada (0)'
set request.jwt.claims = '{}';
select count(*) expedientes from expedientes;

\echo '-- con segundo paso (aal2): A ve lo suyo (1 expediente, 1 perfil)'
set request.jwt.claims = '{"aal":"aal2"}';
select count(*) expedientes from expedientes;
select count(*) perfiles from perfiles;
reset role;
