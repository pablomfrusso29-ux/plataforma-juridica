-- Prueba de fallos con texto completo. Correr después de aplicar todas las migraciones.
-- Cada consulta tiene que dar «t»; las partes son inventadas.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('fa000000-0000-0000-0000-0000000000fa'), ('fb000000-0000-0000-0000-0000000000fb') on conflict do nothing;
-- Hoy los ven todas las cuentas (20270302000000): acá se le saca el permiso a una para probar que el control sigue.
insert into fallos_prueba_lectores values ('fa000000-0000-0000-0000-0000000000fa') on conflict do nothing;
delete from fallos_prueba_lectores where user_id = 'fb000000-0000-0000-0000-0000000000fb';
insert into voces (id, codigo, nombre) values (999901, 'PRU-001', 'Voz de prueba') on conflict do nothing;
insert into fallos_prueba (id, caratula, partes, nombres, por_nombre, tribunal, fecha, tipo, numero, cita, url, enlace_propio, tema, pdf_sha256, controlado_el, jurisdiccion) values
  ('pru-1', 'BIZZOTTI, ANA C/ TALLER SUR S.R.L. - ORDINARIO - DESPIDO', 'BIZZOTTI, ANA C/ TALLER SUR S.R.L.', '{Molino}', true, 'Tribunal', '2024-01-01', 'Sentencia', 1, 'c', 'https://ejemplo.test/1', true, null, repeat('a', 64), now(), 'Córdoba'),
  ('pru-2', 'V., J. E. C/ GONZÁLEZ, PEDRO - ORDINARIO - DESPIDO', 'V., J. E. C/ GONZÁLEZ, PEDRO', '{}', true, 'Tribunal', '2024-01-02', 'Sentencia', 2, 'c', 'https://ejemplo.test/2', true, null, repeat('b', 64), now(), 'Mendoza'),
  ('pru-3', 'QUIROGA, LUZ C/ PAZ, JUAN - VIOLENCIA FAMILIAR', 'QUIROGA, LUZ C/ PAZ, JUAN', '{}', false, 'Tribunal', '2024-01-03', 'Sentencia', 3, 'c', 'https://ejemplo.test/3', true, null, repeat('c', 64), now(), 'Córdoba');
insert into fallos_prueba (id, caratula, partes, por_nombre, tribunal, fecha, tipo, cita, url, enlace_propio, resultado_oficial, pdf_sha256, controlado_el, jurisdiccion) values
  ('pru-4', 'NORTE SUR S.A. C/ EN S/ PROCESO DE CONOCIMIENTO', 'NORTE SUR S.A. C/ EN', true, 'Corte', '2024-01-04', 'Sentencia', 'c', 'https://ejemplo.test/4', true, 'Queja. Desestima por inoficiosa.', repeat('d', 64), now(), 'Nación');
insert into fallos_prueba_paginas (fallo_id, pagina, texto) values
  ('pru-4', 1, 'Se rechaza la presentación directa.'),
  ('pru-1', 1, 'Se discute la indemnización por antigüedad.'),
  ('pru-2', 1, 'Primera página, sin nada.'),
  ('pru-2', 2, 'Como se dijo en «Bizzotti», la pérdida de confianza tiene que probarse.'),
  ('pru-3', 1, 'Quiroga dijo otra cosa.');
insert into fallos_prueba_voces values ('pru-1', 999901, 'Exacta'), ('pru-4', 999901, 'Sugerida');
select indexar_fallo_prueba(id) from fallos_prueba where id like 'pru-%';
select count(busqueda) = 4 as "indexa" from fallos_prueba where id like 'pru-%';

-- debe fallar: o trae resumen o trae solo el resultado, no los dos
update fallos_prueba set resumen_oficial = 'x' where id = 'pru-4';

set role authenticated;
set request.jwt.claim.sub = 'fb000000-0000-0000-0000-0000000000fb';
select count(*) = 0 as "otra cuenta no ve los fallos" from fallos_prueba;
select count(*) = 0 as "ni las páginas" from fallos_prueba_paginas;
select count(*) = 0 as "ni las voces" from fallos_prueba_voces;
select count(*) = 0 as "ni quién los ve" from fallos_prueba_lectores;
select count(*) = 0 as "ni los encuentra" from buscar_fallos_prueba('bizzotti');
-- deben fallar: nadie se anota ni carga desde la app
insert into fallos_prueba_lectores values ('fb000000-0000-0000-0000-0000000000fb');
update fallos_prueba set caratula = 'x';

set request.jwt.claim.sub = 'fa000000-0000-0000-0000-0000000000fa';
select bool_and((select b.id || b.por from buscar_fallos_prueba(x) b limit 1) = 'pru-1nombre') as "mal escrito, lleva al mismo fallo"
  from unnest(array['bizotti', 'Bizzoti', 'vizzotti', 'fallo Bizotti', 'bizoti c/ taller', 'molino', 'Bizzotto']) x;
select (select count(*) from buscar_fallos_prueba('gonsales') where por = 'nombre') = 1 as "gonsales es González";
select (select count(*) from buscar_fallos_prueba('V. J. E.')) = 1 as "iniciales";
select count(*) = 0 as "violencia no se busca por persona" from buscar_fallos_prueba('quiroga');
select string_agg(id || por, ',') = 'pru-1nombre,pru-2texto' as "suma los fallos que lo citan" from buscar_fallos_prueba('bizotti');
select pagina = 2 and extracto like '%⟦Bizzotti⟧%' as "marca la cita" from buscar_fallos_prueba('bizotti') where por = 'texto';
select id = 'pru-2' and pagina = 2 and extracto like '%⟦pérdida⟧ de ⟦confianza⟧%' as "busca en el texto sin tildes" from buscar_fallos_prueba('perdida de confianza');
select string_agg(id, ',') = 'pru-4,pru-1' as "filtra por voz" from buscar_fallos_prueba(null, 999901);
select string_agg(id, ',') = 'pru-2' as "filtra por provincia" from buscar_fallos_prueba(lugar => 'Mendoza') where id like 'pru-%';
select cantidad = 2 as "cuenta las voces" from voces_fallos_prueba() where id = 999901;
select cantidad = 1 as "y las de un lugar" from voces_fallos_prueba('Nación') where id = 999901;
select string_agg(id, ',') = 'pru-4' as "busca en lo que resolvió, si no hay resumen" from buscar_fallos_prueba('desestima inoficiosa');
select count(*) = 1 and min(total) >= 3 as "cuenta los que no entran" from buscar_fallos_prueba(limite => 1);
select count(*) = 4 as "sin texto, todos" from buscar_fallos_prueba() where id like 'pru-%';
select count(*) = 0 as "signos sueltos no rompen" from buscar_fallos_prueba('"( & |');

reset role;
delete from fallos_prueba where id like 'pru-%';
delete from fallos_prueba_lectores where user_id = 'fa000000-0000-0000-0000-0000000000fa';
delete from voces where id = 999901;
