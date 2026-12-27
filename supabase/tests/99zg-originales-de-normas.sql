-- Prueba de los originales de las normas. Correr después de aplicar todas las migraciones.
-- Cada consulta tiene que dar «t».
\set ON_ERROR_STOP 0
reset role;
insert into biblioteca_normas (id, tipo, titulo, orden) values ('ley-pru-1', 'Ley', 'Ley de prueba', 9999) on conflict do nothing;

set role service_role;
insert into normas_originales (norma_id, url, html) values ('ley-pru-1', 'https://www.argentina.gob.ar/normativa/x', '<p>Artículo 1º</p>');
-- debe fallar: otro sitio
update normas_originales set url = 'https://www.argentina.gob.ar.ejemplo.test/x' where norma_id = 'ley-pru-1';

set role authenticated;
set request.jwt.claim.sub = 'fb000000-0000-0000-0000-0000000000fb';
select count(*) = 1 as "con sesión se lee" from normas_originales where norma_id = 'ley-pru-1';
-- deben fallar: la app no escribe
update normas_originales set html = 'x';
delete from normas_originales;

set role anon;
-- debe fallar: sin sesión no se lee
select count(*) from normas_originales;

reset role;
delete from biblioteca_normas where id = 'ley-pru-1';
select count(*) = 0 as "se va con la norma" from normas_originales where norma_id = 'ley-pru-1';
