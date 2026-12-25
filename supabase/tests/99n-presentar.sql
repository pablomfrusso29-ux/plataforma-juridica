-- Prueba de «Marcar como presentado» y del plazo que se agenda solo. Correr
-- después de aplicar todas las migraciones. Partes inventadas. Las líneas
-- marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f3000000-0000-0000-0000-00000000000a'), ('f3000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f3000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f3000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
insert into casos (id, cliente_id, titulo) values
  ('f3000000-0000-0000-0000-0000000000d2', 'f3000000-0000-0000-0000-0000000000c1', 'Otro caso');
insert into expedientes (id, caso_id, caratula) values
  ('f3000000-0000-0000-0000-0000000000e2', 'f3000000-0000-0000-0000-0000000000d2', 'De otro caso');
reset role;
insert into consultas (id, user_id, cliente_id, titulo) values
  ('f3000000-0000-0000-0000-0000000000c2', 'f3000000-0000-0000-0000-00000000000a', 'f3000000-0000-0000-0000-0000000000c1', 'Consulta de prueba');
insert into problemas (id, consulta_id, user_id, titulo, camino) values
  ('f3000000-0000-0000-0000-0000000000f1', 'f3000000-0000-0000-0000-0000000000c2', 'f3000000-0000-0000-0000-00000000000a', 'Problema', 'tramite_administrativo');
insert into problema_escritos (id, user_id, problema_id, tipo, titulo, lado, estado, texto) values
  ('f3000000-0000-0000-0000-0000000000a1', 'f3000000-0000-0000-0000-00000000000a', 'f3000000-0000-0000-0000-0000000000f1', 'nota', 'Recurso', 'particular', 'listo', 'x');
set role authenticated;

\echo '-- debe fallar: el problema todavía no tiene caso'
select presentar_escrito('2026-12-28', p_proyecto => 'f3000000-0000-0000-0000-0000000000a1');
select not agendar_plazo_problema('f3000000-0000-0000-0000-0000000000f1', 'Presentar', '2027-01-05') as "sin aceptar no agenda";

select aceptar_problema('f3000000-0000-0000-0000-0000000000f1') as caso \gset
\echo '-- debe fallar: calculado sin título; no queda anotado como agendado'
select agendar_plazo_problema('f3000000-0000-0000-0000-0000000000f1', null, '2027-01-05', 10, 'habiles_administrativos', 'Norma');
select agendar_plazo_problema('f3000000-0000-0000-0000-0000000000f1', 'Presentar', '2027-01-05', 10, 'habiles_administrativos', 'Norma') as "agenda el plazo";
select not agendar_plazo_problema('f3000000-0000-0000-0000-0000000000f1', 'Presentar', '2027-01-05', 10, 'habiles_administrativos', 'Norma') as "la segunda vez no";
select count(*) = 1 and bool_and(origen = 'calculado' and norma = 'Norma') as "quedó uno, con su norma" from vencimientos where caso_id = :'caso';

insert into expedientes (id, caso_id, caratula) values ('f3000000-0000-0000-0000-0000000000e1', :'caso', 'Expediente de prueba');
insert into vencimientos (id, caso_id, titulo, fecha) values
  ('f3000000-0000-0000-0000-000000000091', :'caso', 'Audiencia', '2027-02-01'),
  ('f3000000-0000-0000-0000-000000000092', 'f3000000-0000-0000-0000-0000000000d2', 'De otro caso', '2027-02-01');
select id as v1 from vencimientos where caso_id = :'caso' and titulo = 'Presentar' \gset
select id as t1 from tareas where caso_id = :'caso' \gset

\echo '-- debe fallar: expediente de otro caso'
select presentar_escrito('2026-12-28', p_proyecto => 'f3000000-0000-0000-0000-0000000000a1', p_expediente => 'f3000000-0000-0000-0000-0000000000e2');
\echo '-- debe fallar: el archivo está en la carpeta de otro'
select presentar_escrito('2026-12-28', p_proyecto => 'f3000000-0000-0000-0000-0000000000a1', p_expediente => 'f3000000-0000-0000-0000-0000000000e1',
  p_adjunto => '{"storage_path": "f3000000-0000-0000-0000-00000000000b/x/1-a.pdf", "nombre": "a.pdf"}');
select count(*) = 0 as "lo que falla no deja un movimiento a medias" from movimientos where expediente_id = 'f3000000-0000-0000-0000-0000000000e1';

set request.jwt.claim.sub = 'f3000000-0000-0000-0000-00000000000b';
\echo '-- debe fallar: otro abogado'
select presentar_escrito('2026-12-28', p_proyecto => 'f3000000-0000-0000-0000-0000000000a1');
select not agendar_plazo_problema('f3000000-0000-0000-0000-0000000000f1', 'x', '2027-01-05') as "otro abogado no agenda";
set request.jwt.claim.sub = 'f3000000-0000-0000-0000-00000000000a';

select presentar_escrito('2026-12-28', p_proyecto => 'f3000000-0000-0000-0000-0000000000a1', p_expediente => 'f3000000-0000-0000-0000-0000000000e1',
  p_impulsa => true,
  p_adjunto => '{"storage_path": "f3000000-0000-0000-0000-00000000000a/f3000000-0000-0000-0000-0000000000e1/1-a.pdf", "nombre": "a.pdf", "mime": "application/pdf", "tamano_bytes": 10}',
  p_vencimientos => array[:'v1', 'f3000000-0000-0000-0000-000000000092']::uuid[], p_tareas => array[:'t1']::uuid[]) as mov \gset
select tipo = 'escrito_propio' and titulo = 'Recurso' and impulsa and fecha = '2026-12-28' as "queda el movimiento" from movimientos where id = :'mov';
select count(*) = 1 as "con su constancia" from adjuntos where movimiento_id = :'mov';
select presentado_el = '2026-12-28' and presentado_en = :'mov' as "el escrito queda presentado" from problema_escritos where id = 'f3000000-0000-0000-0000-0000000000a1';
select array_agg(titulo) = '{Presentar}' as "cierra solo el vencimiento elegido del caso" from vencimientos where cumplido and user_id = 'f3000000-0000-0000-0000-00000000000a';
select hecha as "y la tarea" from tareas where id = :'t1';
\echo '-- debe fallar: ya está presentado'
select presentar_escrito('2026-12-28', p_proyecto => 'f3000000-0000-0000-0000-0000000000a1');

delete from movimientos where id = :'mov';
select presentado_el is not null and presentado_en is null as "sin el movimiento, sigue presentado" from problema_escritos where id = 'f3000000-0000-0000-0000-0000000000a1';
update problema_escritos set presentado_el = null where id = 'f3000000-0000-0000-0000-0000000000a1';

insert into escritos (id, caso_id, modelo, titulo) values ('f3000000-0000-0000-0000-0000000000a2', :'caso', 'presentacion', 'Desde un modelo');
select presentar_escrito('2026-12-28', p_escrito => 'f3000000-0000-0000-0000-0000000000a2') is null as "sin expediente no hay movimiento";
select presentado_el = '2026-12-28' as "pero queda la fecha" from escritos where id = 'f3000000-0000-0000-0000-0000000000a2';

reset role;
delete from clientes where id = 'f3000000-0000-0000-0000-0000000000c1';
