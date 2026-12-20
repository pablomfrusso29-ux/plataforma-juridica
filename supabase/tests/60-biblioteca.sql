-- Prueba de la biblioteca normativa y sus sumarios. Correr después de aplicar
-- 20261224000000_biblioteca_normativa.sql y 20261224010000_biblioteca_sumarios.sql.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;

-- Carga de prueba (como el panel de Supabase): una norma y un fallo inventados.
insert into biblioteca_normas (id, tipo, titulo, orden) values ('ley-prueba', 'Ley', 'Ley de prueba', 1);
insert into biblioteca_referencias (id, norma_id, categoria, titulo, url)
values (900001, 'ley-prueba', 'Jurisprudencia Local', 'Actora c/ Organismo s/ prueba', 'https://example.org/fallo.pdf');

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"app_metadata": {}}';

\echo '-- ok: un usuario común lee normas y referencias'
select count(*) as normas from biblioteca_normas;
select count(*) as referencias from biblioteca_referencias where id = 900001;
\echo '-- debe fallar: un usuario común no carga referencias'
insert into biblioteca_referencias (categoria, titulo) values ('Doctrina', 'Intento');
\echo '-- debe fallar: un usuario común no escribe sumarios'
insert into biblioteca_sumarios (referencia_id, supuesto, regla) values (900001, 'Supuesto', 'Regla');

\echo '-- ok: un editor escribe un borrador y un validado'
set request.jwt.claims = '{"app_metadata": {"rol": "editor"}}';
insert into biblioteca_sumarios (referencia_id, orden, supuesto, regla) values (900001, 1, 'La actora reclama', 'Regla en borrador');
insert into biblioteca_sumarios (referencia_id, orden, supuesto, regla, estado, validado_por, validado_el)
values (900001, 2, 'La demandada omite', 'Regla validada', 'validado', '11111111-1111-1111-1111-111111111111', now());
\echo '-- debe fallar: validado sin quién ni cuándo'
insert into biblioteca_sumarios (referencia_id, supuesto, regla, estado) values (900001, 'S', 'R', 'validado');
\echo '-- el editor ve los 2'
select count(*) from biblioteca_sumarios;

\echo '-- un usuario común ve solo el validado (1)'
set request.jwt.claims = '{"app_metadata": {}}';
select count(*) from biblioteca_sumarios;
\echo '-- no puede borrar ni cambiar (0 filas)'
delete from biblioteca_sumarios;
update biblioteca_sumarios set regla = 'cambiada';
select regla from biblioteca_sumarios;

\echo '-- debe fallar: el usuario no puede hacerse editor'
update auth.users set raw_user_meta_data = '{"rol": "editor"}';

reset role;
delete from biblioteca_referencias where id = 900001;
delete from biblioteca_normas where id = 'ley-prueba';
