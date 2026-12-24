-- Prueba de la base de fallos. Correr después de aplicar todas las migraciones.
-- Los fallos son inventados. Las consultas tienen que dar «t»; las marcadas
-- «debe fallar» tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('f1000000-0000-0000-0000-00000000000f') on conflict do nothing;
insert into voces (id, codigo, nombre) values (9101, 'PRU-F1', 'Sumario de prueba'), (9102, 'PRU-F2', 'Licitación de prueba') on conflict do nothing;
set role service_role;
insert into fallos (id, url, tribunal, fecha, caratula, expediente, paginas, texto_calidad, pdf_sha256, controlado_el) values
 ('juris-1', 'https://juris.justierradelfuego.gov.ar/fallo/1', 'Tribunal de prueba', '2020-05-04', 'Actora c/ Organismo', '1/20', 3, 'digital', repeat('a', 64), now()),
 ('juris-2', 'https://juris.justierradelfuego.gov.ar/fallo/2', 'Tribunal de prueba', '2021-05-04', 'Empresa c/ Municipio', '2/21', 1, 'ocr', repeat('b', 64), now()),
 ('juris-3', 'https://juris.justierradelfuego.gov.ar/fallo/3', 'Tribunal de prueba', '2022-05-04', 'Agente c/ Organismo', '3/22', 1, 'digital', repeat('c', 64), null);
insert into fallo_paginas (fallo_id, pagina, texto) values
 ('juris-1', 1, 'La agente impugna la cesantía dispuesta por inasistencias.'),
 ('juris-1', 2, E'La cesantía de un agente de planta permanente exige\nsumario previo, aun ante inasistencias   reiteradas.'),
 ('juris-1', 3, 'Se imponen las costas a la vencida.'),
 ('juris-2', 1, 'El oferente impugna la adjudicación de la licitación por apartarse del pliego.'),
 ('juris-3', 1, 'La cesantía sin sumario previo por inasistencias es nula.');
insert into fuente_voces (fuente_tipo, fuente_id, voz_id, origen) values
 ('fallo', 'juris-1', 9101, 'manual'), ('fallo', 'juris-2', 9102, 'manual'), ('fallo', 'juris-3', 9101, 'manual');

select count(*) = 2 and bool_and(fallo_id = 'juris-1') and bool_and(not verificado) as "palabras sueltas, 2 páginas por fallo, solo controlados"
  from buscar_fallos('Cesantía sin sumario por inasistencias de agente', array[9101], 12);
select (array_agg(pagina))[1] = 2 as "la página que más se parece va primero" from buscar_fallos('cesantía sumario previo inasistencias planta', null, 12);
select count(*) = 1 as "el límite cuenta filas" from buscar_fallos('cesantía inasistencias agente', null, 1);
select count(*) = 0 as "un tema que no está no devuelve nada" from buscar_fallos('expropiación de un inmueble por utilidad pública de agente', null, 12);
select count(*) = 0 as "sin palabras no devuelve nada" from buscar_fallos('', array[9101], 12);
select count(*) = 0 as "compartir la voz no alcanza" from buscar_fallos('usucapión de un terreno rural', array[9101], 12);

-- debe fallar: el pasaje no está en esa página
insert into fallo_pasajes (fallo_id, pagina, pasaje, regla, estado, control, verificado_el) values
 ('juris-1', 1, 'exige sumario previo, aun ante inasistencias', 'x', 'verificado', 'copia_literal', now());
-- debe fallar: control contra la imagen sin decir quién lo hizo
insert into fallo_pasajes (fallo_id, pagina, pasaje, regla, estado, control, verificado_el) values
 ('juris-2', 1, 'texto leído de la imagen', 'x', 'verificado', 'contra_imagen', now());
insert into fallo_pasajes (fallo_id, pagina, pasaje, regla, lado, estado, control, verificado_el) values
 ('juris-1', 2, 'Exige sumario previo, aun ante inasistencias reiteradas', 'La cesantía exige sumario.', 'particular', 'verificado', 'copia_literal', now());
select count(*) = 1 and bool_and(verificado and lado = 'particular' and pagina = 2) as "con pasaje verificado viene el pasaje"
  from buscar_fallos('cesantía inasistencias agente', array[9101], 12);
-- debe fallar: cambiar un pasaje verificado por otro texto
update fallo_pasajes set pasaje = 'No exige sumario previo en ningún caso' where fallo_id = 'juris-1';
-- debe fallar: enlace que no es del sitio oficial
insert into fallos (id, url, tribunal, fecha, caratula, paginas, texto_calidad, pdf_sha256) values
 ('juris-9', 'https://otro.sitio/9', 'x', '2020-01-01', 'x', 1, 'digital', repeat('d', 64));

set role authenticated;
set request.jwt.claim.sub = 'f1000000-0000-0000-0000-00000000000f';
select count(*) = 0 as "sin publicar, los usuarios no ven fallos" from fallos;
select count(*) = 0 as "ni sus pasajes" from fallo_pasajes;
-- debe fallar: el texto completo es solo del servidor
select count(*) from fallo_paginas;
-- debe fallar: la búsqueda es solo del servidor
select count(*) from buscar_fallos('cesantía', null, 5);
-- debe fallar: un usuario no carga fallos
insert into fallo_pasajes (fallo_id, pagina, pasaje, regla) values ('juris-1', 1, 'impugna la cesantía', 'x');
reset role;
update fallos set publicado = true where id = 'juris-1';
set role authenticated;
select count(*) = 1 as "publicado, se ve" from fallos;
select count(*) = 1 as "y su pasaje verificado también" from fallo_pasajes;
reset role;
