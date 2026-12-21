-- Prueba del índice de fallos. Correr después de aplicar todas las migraciones.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('f0000000-0000-0000-0000-00000000000f') on conflict do nothing;
set role service_role;
insert into fallos_tdf (url, estado, caratula, sumario) values
 ('https://www.justierradelfuego.gov.ar/prueba-a.pdf', 'indexado', 'Actora c/ Provincia s/ cesantía', 'Se analiza la cesantía de un agente de la administración pública.'),
 ('https://www.justierradelfuego.gov.ar/prueba-b.pdf', 'pendiente', null, null);
-- debe fallar: enlace que no es del sitio oficial
insert into fallos_tdf (url) values ('https://otro.sitio/x.pdf');
set role authenticated;
set request.jwt.claim.sub = 'f0000000-0000-0000-0000-00000000000f';
select count(*) = 1 as "solo se ven los indexados" from fallos_tdf;
select count(*) = 1 as "busca con variantes de palabras" from fallos_tdf where busqueda @@ websearch_to_tsquery('spanish', 'cesantías agente');
-- debe fallar: un usuario no carga fallos
insert into fallos_tdf (url) values ('https://www.justierradelfuego.gov.ar/c.pdf');
reset role;
