-- Prueba de «Importar el historial»: cargar, no pisar, deshacer y la seguridad.
-- Correr después de aplicar todas las migraciones. Partes inventadas.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
\set a 'f6000000-0000-0000-0000-00000000000a'
\set b 'f6000000-0000-0000-0000-00000000000b'
\set e1 'f6000000-0000-0000-0000-0000000000e1'
\set e2 'f6000000-0000-0000-0000-0000000000e2'
\set i1 'f6000000-0000-0000-0000-0000000000a1'
\set i2 'f6000000-0000-0000-0000-0000000000a2'
\set k 'https://kayen.justierradelfuego.gov.ar/expediente/aaaaaaaaaaaaaaaaaaaaaaaa'
reset role;
insert into auth.users (id) values (:'a'), (:'b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = :'a';
insert into clientes (id, nombre) values ('f6000000-0000-0000-0000-0000000000c1', 'Cliente Ejemplo');
insert into casos (id, cliente_id, titulo) values ('f6000000-0000-0000-0000-0000000000d1', 'f6000000-0000-0000-0000-0000000000c1', 'Uno c/ Dos');
insert into expedientes (id, caso_id, caratula, numero) values (:'e1', 'f6000000-0000-0000-0000-0000000000d1', 'Uno c/ Dos', '1/2026');
insert into expedientes (id, caso_id, caratula, numero, enlace_kayen)
  values (:'e2', 'f6000000-0000-0000-0000-0000000000d1', 'Uno c/ Tres', '2/2026', 'https://kayen.justierradelfuego.gov.ar/expediente/bbbb');

select importar_planilla(:'i1', 'historial.xlsx', '[]', '[]', jsonb_build_array(
  jsonb_build_object('expediente', :'e1', 'fecha', '2026-05-04', 'tipo', 'cedula', 'titulo', 'Cédula', 'descripcion', 'Traslado', 'vencimiento', null),
  jsonb_build_object('expediente', :'e1', 'fecha', '2026-06-04', 'tipo', 'audiencia', 'titulo', 'Fija audiencia', 'descripcion', null, 'vencimiento', jsonb_build_object('titulo', 'Audiencia (importado, sin controlar)', 'fecha', '2027-03-04')),
  jsonb_build_object('expediente', :'e2', 'fecha', null, 'tipo', 'otro', 'titulo', 'Pericia', 'descripcion', null, 'vencimiento', jsonb_build_object('titulo', 'Pericia (importado, sin controlar)', 'fecha', '2027-03-05'))),
  jsonb_build_array(jsonb_build_object('expediente', :'e1', 'enlace', :'k'), jsonb_build_object('expediente', :'e2', 'enlace', :'k')));
select movimientos = 2 and vencimientos = 2 and jsonb_array_length(enlaces) = 1 as "anota cuánto cargó" from importaciones where id = :'i1';
select count(*) = 2 as "ninguno impulsa hasta que se confirme" from movimientos where importacion_id = :'i1' and impulsa is null and user_id = :'a';
select count(*) = 1 as "el vencimiento cuelga de su movimiento" from vencimientos v join movimientos m on m.id = v.movimiento_id where m.titulo = 'Fija audiencia' and v.origen = 'manual' and v.caso_id is not null;
select enlace_kayen = :'k' as "guarda el enlace" from expedientes where id = :'e1';
select enlace_kayen like '%/bbbb' as "no pisa el que ya estaba" from expedientes where id = :'e2';
select importar_planilla(:'i1', 'historial.xlsx', '[]', '[]', jsonb_build_array(jsonb_build_object('expediente', :'e1', 'fecha', '2026-05-04', 'tipo', 'otro', 'titulo', 'x')), '[]');
select count(*) = 2 as "el mismo pedido no carga dos veces" from movimientos where expediente_id = :'e1';

\echo '-- debe fallar: una fila mal no deja nada a medias; un enlace que no es del portal; nada para cargar'
select importar_planilla(:'i2', 'x', '[]', '[]', jsonb_build_array(jsonb_build_object('expediente', :'e1', 'fecha', '2026-05-04', 'tipo', 'otro', 'titulo', 'A medias'), jsonb_build_object('expediente', :'e1', 'fecha', '2026-05-04', 'tipo', 'otro', 'titulo', '')), '[]');
update expedientes set enlace_kayen = null where id = :'e2';
select importar_planilla(:'i2', 'x', '[]', '[]', '[]', jsonb_build_array(jsonb_build_object('expediente', :'e2', 'enlace', 'https://otro.ejemplo/1')));
select importar_planilla(:'i2', 'x', '[]', '[]', '[]', '[]');
select count(*) = 0 as "no quedó nada a medias" from movimientos where titulo = 'A medias';
select count(*) = 1 as "ni la importación" from importaciones;

set request.jwt.claim.sub = :'b';
\echo '-- debe fallar: cargar en la causa de otro, sin causa, y deshacer la de otro'
select importar_planilla(:'i2', 'x', '[]', '[]', jsonb_build_array(jsonb_build_object('expediente', :'e1', 'fecha', '2026-05-04', 'tipo', 'otro', 'titulo', 'Ajeno')), '[]');
select importar_planilla(:'i2', 'x', '[]', '[]', '[]', jsonb_build_array(jsonb_build_object('expediente', :'e1', 'enlace', :'k')));
select importar_planilla(:'i2', 'x', '[]', '[]', '[{"fecha":"2026-05-04","tipo":"otro","titulo":"Sin causa"}]', '[]');
select deshacer_importacion(:'i1');

-- Lo que ya se trabajó queda: confirmar si impulsa es trabajo.
set request.jwt.claim.sub = :'a';
update movimientos set impulsa = true where titulo = 'Cédula';
select deshacer_importacion(:'i1') = 1 as "queda solo el movimiento confirmado";
select count(*) = 0 as "los vencimientos se fueron" from vencimientos where expediente_id in (:'e1', :'e2');
select enlace_kayen is null as "el enlace importado se fue" from expedientes where id = :'e1';
select count(*) = 2 as "las causas siguen" from expedientes where user_id = :'a';

-- Un vencimiento cumplido queda, y su movimiento también. Un enlace cambiado después no se toca.
select importar_planilla(:'i2', 'x', '[]', '[]', jsonb_build_array(
  jsonb_build_object('expediente', :'e2', 'fecha', '2026-06-04', 'tipo', 'otro', 'titulo', 'M', 'vencimiento', jsonb_build_object('titulo', 'V', 'fecha', '2027-03-04'))),
  jsonb_build_array(jsonb_build_object('expediente', :'e2', 'enlace', :'k')));
update vencimientos set cumplido = true where titulo = 'V';
update expedientes set enlace_kayen = 'https://kayen.justierradelfuego.gov.ar/expediente/cccc' where id = :'e2';
select deshacer_importacion(:'i2') = 2 as "queda el vencimiento trabajado con su movimiento";
select enlace_kayen like '%/cccc' as "el enlace cambiado no se toca" from expedientes where id = :'e2';

-- Una importación de causas a la que después se le sumó historial y se le sacó.
select importar_causas('f6000000-0000-0000-0000-0000000000a4', 'c.xlsx', '[{"clave":"k","id":null,"nombre":"Nuevo","tipo":"persona"}]',
  '[{"cliente":"k","titulo":"Tres","etapa":"tramite","expediente":{"caratula":"Tres","numero":"3/2026","tipo":"judicial","jurisdiccion":"tdf","estado":"activo"}}]');
select importar_planilla('f6000000-0000-0000-0000-0000000000a5', 'h.xlsx', '[]', '[]', jsonb_build_array(jsonb_build_object('expediente', (select id from expedientes where numero = '3/2026'), 'fecha', '2026-05-04', 'tipo', 'otro', 'titulo', 'x')), '[]');
select deshacer_importacion('f6000000-0000-0000-0000-0000000000a5') = 0 as "se deshace el historial";
select deshacer_importacion('f6000000-0000-0000-0000-0000000000a4') = 0 as "y después las causas";

-- Causas e historial en el mismo pedido, sobre una causa nueva y una que ya estaba.
\set n 'f6000000-0000-0000-0000-0000000000e9'
\set i7 'f6000000-0000-0000-0000-0000000000a7'
select importar_planilla(:'i7', 'todo.xlsx', '[{"clave":"k","id":null,"nombre":"Otro","tipo":"persona"}]',
  jsonb_build_array(jsonb_build_object('cliente', 'k', 'titulo', 'Nueve', 'etapa', 'tramite', 'expediente', jsonb_build_object('id', :'n', 'caratula', 'Nueve', 'tipo', 'judicial', 'jurisdiccion', 'cordoba', 'estado', 'activo'))),
  jsonb_build_array(jsonb_build_object('expediente', :'n', 'fecha', '2026-05-04', 'tipo', 'otro', 'titulo', 'De la nueva', 'impulsa', true),
    jsonb_build_object('expediente', :'e1', 'fecha', '2026-05-05', 'tipo', 'otro', 'titulo', 'De la vieja')),
  jsonb_build_array(jsonb_build_object('expediente', :'n', 'enlace', 'https://www.justiciacordoba.gob.ar/ver?id=1')));
select casos = 1 and movimientos = 2 and jsonb_array_length(enlaces) = 1 as "una sola importación con todo" from importaciones where id = :'i7';
select enlace_portal like '%id=1' and enlace_kayen is null as "el enlace de otra provincia va en su lugar" from expedientes where id = :'n';
select deshacer_importacion(:'i7') = 0 as "se deshace todo junto";
select count(*) = 0 as "sin restos" from movimientos where titulo like 'De la%';
select importar_planilla('f6000000-0000-0000-0000-0000000000a8', 'todo.xlsx', '[{"clave":"k","id":null,"nombre":"Otro","tipo":"persona"}]',
  jsonb_build_array(jsonb_build_object('cliente', 'k', 'titulo', 'Nueve', 'etapa', 'tramite', 'expediente', jsonb_build_object('id', :'n', 'caratula', 'Nueve', 'tipo', 'judicial', 'jurisdiccion', 'cordoba', 'estado', 'activo'))),
  jsonb_build_array(jsonb_build_object('expediente', :'n', 'fecha', '2026-05-04', 'tipo', 'otro', 'titulo', 'Uno'), jsonb_build_object('expediente', :'n', 'fecha', '2026-05-05', 'tipo', 'otro', 'titulo', 'Dos')), '[]');
update movimientos set impulsa = true where titulo = 'Uno';
select deshacer_importacion('f6000000-0000-0000-0000-0000000000a8') = 1 as "queda el caso trabajado";
select count(*) = 2 as "entero, con todo su historial" from movimientos where expediente_id = :'n';

-- Con la verificación en dos pasos pendiente no se importa.
reset role;
insert into auth.mfa_factors (user_id, status) values (:'b', 'verified');
set role authenticated;
set request.jwt.claim.sub = :'b';
\echo '-- debe fallar: faltan los dos pasos'
select importar_planilla('f6000000-0000-0000-0000-0000000000a6', 'x', '[]', '[]', '[]', '[{}]');
reset role;
set role anon;
\echo '-- debe fallar: sin sesión'
select importar_planilla(:'i2', 'x', '[]', '[]', '[]', '[{}]');
reset role;
delete from auth.users where id in (:'a', :'b');
select count(*) = 0 as "al borrar la cuenta se va todo" from importaciones;
